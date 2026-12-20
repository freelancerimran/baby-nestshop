import 'server-only';
import { db } from './db';
import { adjustStockTx, type Tx } from './stock';
import { getSetting } from './settings';
import { normalizePhone } from './utils';
import { evaluateCoupon, normCode } from './coupons';
import { bundleOrderLines } from './landing/pricing';
import { pickVariant, wantedItems, type ComboProduct } from './landing/combo';
import { compactAttribution, type LandingHandoff } from './landing/attribution';
import type { CourierProvider, OrderSource, OrderStatus, PaymentMethod, PaymentStatus } from '@prisma/client';

export type NewOrderInput = {
  source: OrderSource;
  channel: string;
  status?: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  trxId?: string;
  senderNumber?: string;
  customer: { name: string; phone: string; email?: string; address: string; area?: string; district?: string };
  notes?: string;
  items: { variantId: string; qty: number; unitPrice?: number }[];
  discount?: number;
  couponCode?: string;
  shippingFee?: number; // storefront ignores this and computes from settings
  courier?: CourierProvider;
  createdById?: string | null;
  allowPriceOverride?: boolean;
  tracking?: { fbp?: string; fbc?: string; ip?: string; ua?: string; url?: string };
  /** Landing-page bundle. Items are rebuilt from the DB tier; client items/prices are ignored. */
  landing?: LandingHandoff;
};

export async function computeShipping(subtotal: number, district?: string) {
  const s = await getSetting('store');
  if (s.freeShippingOver > 0 && subtotal >= s.freeShippingOver) return 0;
  return (district || '').trim().toLowerCase() === 'dhaka' ? s.shippingInsideDhaka : s.shippingOutsideDhaka;
}

const TX_OPTS = { maxWait: 10000, timeout: 20000 };

export async function createOrder(input: NewOrderInput) {
  if (!input.items.length && !input.landing) throw new Error('Add at least one item.');
  const merged = new Map<string, { qty: number; unitPrice?: number }>();
  for (const it of input.items) {
    const qty = Math.floor(it.qty);
    if (!(qty >= 1)) throw new Error('Quantity must be at least 1.');
    const prev = merged.get(it.variantId);
    merged.set(it.variantId, { qty: (prev?.qty ?? 0) + qty, unitPrice: it.unitPrice });
  }

  // Pre-fetch store settings outside the transaction to save round-trips inside TX
  const storeSettings = input.source === 'STOREFRONT' ? await getSetting('store') : null;

  return db.$transaction(async (tx) => {
    // Landing bundle: the tier in the DB is the only source of qty / price / free shipping.
    // Single tiers = page variant × qty; combo tiers = several products (comboItems) for one price.
    let bundle: { lpId: string; slug: string; tierId: string; label: string; price: number; freeShipping: boolean } | null = null;
    if (input.landing) {
      const tier = await tx.landingPageBundleTier.findFirst({
        where: { id: input.landing.tierId, landingPageId: input.landing.landingPageId, active: true },
        include: { landingPage: { select: { id: true, slug: true, published: true, productId: true, variantId: true } } },
      });
      if (!tier || !tier.landingPage.published) throw new Error('This offer is no longer available. Please refresh the page.');
      if (input.couponCode && normCode(input.couponCode)) throw new Error('Coupons cannot be combined with bundle offers.');
      const wanted = wantedItems(tier, tier.landingPage);
      if (!wanted.length) throw new Error('This offer is not linked to a product yet.');
      const products = await tx.product.findMany({
        where: { id: { in: [...new Set(wanted.map((w) => w.productId))] } },
        select: { id: true, name: true, images: true, status: true, variants: { orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, price: true, stock: true, images: true, active: true } } },
      });
      const byId = new Map<string, ComboProduct>(products.map((p): [string, ComboProduct] => [p.id, p]));
      merged.clear();
      for (const w of wanted) {
        const p = byId.get(w.productId);
        const v = p ? pickVariant(p, w.variantId) : undefined;
        if (!p || !v) throw new Error(`${p?.name ?? 'A product in this offer'} is no longer available.`);
        merged.set(v.id, { qty: (merged.get(v.id)?.qty ?? 0) + w.qty }); // same variant twice → one line, qty added
      }
      bundle = { lpId: tier.landingPage.id, slug: tier.landingPage.slug, tierId: tier.id, label: tier.label, price: tier.price, freeShipping: tier.freeShipping };
    }

    const variants = await tx.variant.findMany({
      where: { id: { in: [...merged.keys()] } },
      include: { product: true },
    });
    if (variants.length !== merged.size) throw new Error('One or more products are no longer available.');

    const lines = variants.map((v) => {
      const m = merged.get(v.id)!;
      if (!v.active || v.product.status !== 'ACTIVE') throw new Error(`${v.product.name} is not available.`);
      const unit = input.allowPriceOverride && m.unitPrice !== undefined && m.unitPrice >= 0 ? Math.round(m.unitPrice) : v.price;
      return { v, qty: m.qty, unit };
    });
    // Bundle: split the DB tier price over all lines (regular unit prices kept; saving → discount).
    let bundleDiscount = 0;
    if (bundle) {
      const alloc = bundleOrderLines(lines.map((l) => ({ price: l.v.price, qty: l.qty })), bundle.price);
      lines.forEach((l, i) => { l.unit = alloc.units[i]; });
      bundleDiscount = alloc.discount;
    }
    const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);

    let discount = bundle ? bundleDiscount : input.allowPriceOverride ? Math.max(0, Math.min(Math.round(input.discount ?? 0), subtotal)) : 0;
    const shipBasis = bundle ? subtotal - bundleDiscount : subtotal;
    const baseShipping = bundle?.freeShipping
      ? 0
      : input.source === 'STOREFRONT' && storeSettings
        ? (storeSettings.freeShippingOver > 0 && shipBasis >= storeSettings.freeShippingOver
            ? 0
            : (input.customer.district || '').trim().toLowerCase() === 'dhaka'
              ? storeSettings.shippingInsideDhaka
              : storeSettings.shippingOutsideDhaka)
        : Math.max(0, Math.round(input.shippingFee ?? 0));

    let shippingDiscount = 0;
    let couponCode = '';
    if (input.couponCode && normCode(input.couponCode)) {
      const r = await evaluateCoupon(
        input.couponCode,
        lines.map(({ v, qty, unit }) => ({ productId: v.productId, categoryId: v.product.categoryId, brandId: v.product.brandId, unit, qty })),
        { shipping: baseShipping, phone: normalizePhone(input.customer.phone) }, tx as never,
      );
      discount = Math.min(subtotal, discount + r.discount);
      shippingDiscount = r.shippingDiscount;
      couponCode = r.coupon.code;
    }
    const shippingFee = baseShipping - shippingDiscount;
    const total = subtotal - discount + shippingFee;

    const counter = await tx.counter.upsert({
      where: { name: 'order' }, update: { value: { increment: 1 } }, create: { name: 'order', value: 1001 },
    });
    const number = `BN-${counter.value}`;

    const method = input.paymentMethod;
    const paymentStatus: PaymentStatus =
      input.paymentStatus ?? (method === 'BKASH' || method === 'NAGAD' ? 'PENDING_VERIFICATION' : 'UNPAID');

    const order = await tx.order.create({
      data: {
        number,
        source: input.source,
        channel: input.channel,
        status: input.status ?? 'PENDING',
        paymentMethod: method,
        paymentStatus,
        trxId: (input.trxId || '').trim(),
        senderNumber: (input.senderNumber || '').trim(),
        customerName: input.customer.name.trim(),
        phone: normalizePhone(input.customer.phone),
        email: (input.customer.email || '').trim().toLowerCase(),
        address: input.customer.address.trim(),
        area: (input.customer.area || '').trim(),
        district: (input.customer.district || '').trim(),
        notes: (input.notes || '').trim(),
        subtotal, discount, shippingFee, total, couponCode, shippingDiscount,
        landingPageId: bundle?.lpId ?? null,
        bundleTierId: bundle?.tierId ?? null,
        ...(bundle && compactAttribution(input.landing?.attribution) ? { attribution: compactAttribution(input.landing?.attribution) } : {}),
        courier: input.courier ?? 'NONE',
        createdById: input.createdById ?? null,
        fbp: input.tracking?.fbp ?? '',
        fbc: input.tracking?.fbc ?? '',
        clientIp: input.tracking?.ip ?? '',
        userAgent: input.tracking?.ua ?? '',
        sourceUrl: input.tracking?.url ?? '',
        items: {
          create: lines.map(({ v, qty, unit }) => ({
            productId: v.productId, variantId: v.id, name: v.product.name,
            variantName: v.name === 'Default' ? '' : v.name, sku: v.sku ?? '',
            image: v.images[0] || v.product.images[0] || '', qty, unitPrice: unit, unitCost: v.costPrice,
          })),
        },
        events: {
          create: [{
            type: 'CREATED',
            message: (input.source === 'ADMIN' ? `Order created manually in admin (${input.channel})` : 'Order placed on the storefront') + (couponCode ? ` · coupon ${couponCode}` : '') + (bundle ? ` · landing /lp/${bundle.slug} (${bundle.label})` : ''),
            userId: input.createdById ?? null,
          }],
        },
      },
      include: { items: true },
    });

    // Deterministic Purchase event id shared by browser Pixel and CAPI (see lib/landing/event-ids.ts).
    const eventId = `po_${order.id}`;
    await tx.order.update({ where: { id: order.id }, data: { eventId } });
    order.eventId = eventId;

    const adjustments = [];
    for (const { v, qty } of lines) {
      const r = await tx.variant.updateMany({ where: { id: v.id, stock: { gte: qty } }, data: { stock: { decrement: qty } } });
      if (r.count !== 1) throw new Error(`Not enough stock for ${v.product.name}${v.name !== 'Default' ? ' – ' + v.name : ''}.`);
      adjustments.push({
        variantId: v.id,
        delta: -qty,
        before: v.stock,
        after: v.stock - qty,
        reason: 'Order',
        note: number,
        refType: 'ORDER',
        refId: order.id,
        userId: input.createdById ?? null,
      });
    }
    if (adjustments.length) {
      await tx.stockAdjustment.createMany({ data: adjustments });
    }
    return order;
  }, TX_OPTS);
}

async function log(tx: Tx, orderId: string, type: string, message: string, userId?: string | null) {
  await tx.orderEvent.create({ data: { orderId, type, message, userId: userId ?? null } });
}

export async function changeOrderStatus(id: string, status: OrderStatus, userId?: string | null) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!o) throw new Error('Order not found.');
    if (o.status === status) return o;
    if (o.status === 'CANCELLED' || o.status === 'RETURNED')
      throw new Error(`${o.status === 'CANCELLED' ? 'Cancelled' : 'Returned'} orders cannot be reopened. Create a new order instead.`);
    if (status === 'RETURNED' && !['SHIPPED', 'DELIVERED'].includes(o.status))
      throw new Error('Only shipped or delivered orders can be marked as returned.');
    if (status === 'CANCELLED' && o.status === 'DELIVERED') throw new Error('Delivered orders cannot be cancelled. Mark as returned instead.');

    if ((status === 'CANCELLED' || status === 'RETURNED') && o.stockDeducted) {
      for (const it of o.items) {
        if (it.variantId) {
          await adjustStockTx(tx, {
            variantId: it.variantId, delta: it.qty, reason: status === 'CANCELLED' ? 'Order cancelled' : 'Order returned',
            note: o.number, refType: 'ORDER', refId: o.id, userId,
          });
        }
      }
    }
    const data: Record<string, unknown> = { status };
    if (status === 'CANCELLED' || status === 'RETURNED') data.stockDeducted = false;
    if (status === 'DELIVERED' && o.paymentMethod === 'COD' && o.paymentStatus === 'UNPAID') data.paymentStatus = 'PAID';
    const updated = await tx.order.update({ where: { id }, data });
    await log(tx, id, 'STATUS', `Status changed: ${o.status} → ${status}`, userId);
    return updated;
  }, TX_OPTS);
}

export async function setPaymentVerified(id: string, ok: boolean, userId?: string | null) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id } });
    if (!o) throw new Error('Order not found.');
    const updated = await tx.order.update({
      where: { id },
      data: { paymentStatus: ok ? 'PAID' : 'FAILED', status: ok && o.status === 'PENDING' ? 'CONFIRMED' : o.status },
    });
    await log(tx, id, 'PAYMENT', ok ? `Payment verified (TrxID ${o.trxId || 'n/a'})` : 'Payment marked as failed / not received', userId);
    return updated;
  }, TX_OPTS);
}

/** Permanently removes an order (mistaken / test orders). Stock that was deducted for it is returned first. Items and timeline are deleted with it. */
export async function deleteOrderPermanently(id: string, userId?: string | null) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id }, include: { items: true } });
    if (!o) throw new Error('Order not found.');
    if (o.stockDeducted) {
      for (const it of o.items) {
        if (it.variantId) {
          await adjustStockTx(tx, { variantId: it.variantId, delta: it.qty, reason: 'Order deleted', note: o.number, refType: 'ORDER', refId: o.id, userId });
        }
      }
    }
    await tx.order.delete({ where: { id } });
    return { number: o.number };
  }, TX_OPTS);
}

export const PAYMENT_STATUSES = ['UNPAID', 'PENDING_VERIFICATION', 'PAID', 'FAILED', 'REFUNDED'] as const;
export type PaymentStatusValue = (typeof PAYMENT_STATUSES)[number];

/** Set the payment status from ANY state (e.g. FAILED -> PAID after a mistaken "Not received"). Every change is logged with before/after. */
export async function setPaymentStatus(id: string, next: PaymentStatusValue, userId?: string | null) {
  return db.$transaction(async (tx) => {
    const o = await tx.order.findUnique({ where: { id } });
    if (!o) throw new Error('Order not found.');
    if (o.paymentStatus === next) return o;
    const updated = await tx.order.update({
      where: { id },
      data: { paymentStatus: next, status: next === 'PAID' && o.status === 'PENDING' ? 'CONFIRMED' : o.status },
    });
    await log(tx, id, 'PAYMENT', `Payment status changed: ${o.paymentStatus} → ${next}${o.trxId ? ` (TrxID ${o.trxId})` : ''}`, userId);
    return updated;
  }, TX_OPTS);
}

export async function addOrderNote(id: string, message: string, userId?: string | null) {
  await db.orderEvent.create({ data: { orderId: id, type: 'NOTE', message, userId: userId ?? null } });
}