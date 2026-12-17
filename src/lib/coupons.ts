import 'server-only';
import { db } from './db';
import type { Coupon } from '@prisma/client';

type Client = Pick<typeof db, 'coupon' | 'order'>;
export type CouponLine = { productId: string; categoryId: string | null; brandId: string | null; unit: number; qty: number };
export type CouponResult = { coupon: Coupon; discount: number; shippingDiscount: number; label: string };

export const normCode = (c: string) => (c || '').trim().toUpperCase().replace(/\s+/g, '');
const taka = (n: number) => `৳${n.toLocaleString('en-US')}`;

export function isEligible(c: Pick<Coupon, 'scope' | 'targetIds'>, l: { productId: string; categoryId: string | null; brandId: string | null }) {
  if (c.scope === 'ALL') return true;
  if (c.scope === 'PRODUCTS') return c.targetIds.includes(l.productId);
  if (c.scope === 'CATEGORIES') return !!l.categoryId && c.targetIds.includes(l.categoryId);
  return !!l.brandId && c.targetIds.includes(l.brandId);
}

export function describeCoupon(c: Pick<Coupon, 'type' | 'value' | 'maxDiscount' | 'minSubtotal'>) {
  const base = c.type === 'PERCENT' ? `${c.value}% off${c.maxDiscount ? ` (up to ${taka(c.maxDiscount)})` : ''}`
    : c.type === 'FIXED' ? `${taka(c.value)} off`
    : c.type === 'FREE_SHIPPING' ? 'Free delivery' : `${taka(c.value)} off delivery`;
  return c.minSubtotal ? `${base} on ${taka(c.minSubtotal)}+` : base;
}

/** Validates a coupon for a cart and works out the discounts. Throws Error(message) with a customer-friendly reason. */
export async function evaluateCoupon(
  code: string, lines: CouponLine[], ctx: { shipping: number; phone?: string }, client: Client = db,
): Promise<CouponResult> {
  const c = await client.coupon.findUnique({ where: { code: normCode(code) } });
  if (!c || !c.active) throw new Error('This coupon code is not valid.');
  const now = new Date();
  if (c.startsAt && c.startsAt > now) throw new Error('This coupon is not active yet.');
  if (c.endsAt && c.endsAt < now) throw new Error('This coupon has expired.');

  const eligible = lines.filter((l) => isEligible(c, l));
  if (!eligible.length) throw new Error(c.scope === 'ALL' ? 'This coupon cannot be applied to your cart.' : 'This coupon does not apply to the items in your cart.');
  const eligibleSub = eligible.reduce((s, l) => s + l.unit * l.qty, 0);
  if (c.minSubtotal > 0 && eligibleSub < c.minSubtotal) throw new Error(`Add ${taka(c.minSubtotal - eligibleSub)} more ${c.scope === 'ALL' ? '' : 'of eligible items '}to use this coupon (minimum ${taka(c.minSubtotal)}).`.replace('  ', ' '));

  const live = { status: { notIn: ['CANCELLED', 'RETURNED'] as ('CANCELLED' | 'RETURNED')[] } };
  if (c.usageLimit > 0 && (await client.order.count({ where: { couponCode: c.code, ...live } })) >= c.usageLimit) throw new Error('This coupon has reached its usage limit.');
  const phone = (ctx.phone || '').trim();
  if (phone && c.perCustomerLimit > 0 && (await client.order.count({ where: { couponCode: c.code, phone, ...live } })) >= c.perCustomerLimit) throw new Error('You have already used this coupon.');
  if (phone && c.firstOrderOnly && (await client.order.count({ where: { phone, ...live } })) > 0) throw new Error('This coupon is for first orders only.');

  let discount = 0, shippingDiscount = 0;
  if (c.type === 'PERCENT') {
    discount = Math.floor((eligibleSub * Math.min(100, c.value)) / 100);
    if (c.maxDiscount > 0) discount = Math.min(discount, c.maxDiscount);
  } else if (c.type === 'FIXED') discount = Math.min(c.value, eligibleSub);
  else if (c.type === 'FREE_SHIPPING') shippingDiscount = ctx.shipping;
  else shippingDiscount = Math.min(c.value, ctx.shipping);
  discount = Math.max(0, Math.min(discount, eligibleSub));
  shippingDiscount = Math.max(0, Math.min(shippingDiscount, ctx.shipping));
  return { coupon: c, discount, shippingDiscount, label: c.title || describeCoupon(c) };
}

/** Public offers (showOnStore) that apply to a product — shown on the product page. */
export async function offersForProduct(p: { id: string; categoryId: string | null; brandId: string | null }) {
  const now = new Date();
  const rows = await db.coupon.findMany({
    where: { active: true, showOnStore: true, OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] },
    orderBy: { createdAt: 'desc' }, take: 20,
  });
  return rows.filter((c) => isEligible(c, { productId: p.id, categoryId: p.categoryId, brandId: p.brandId }))
    .slice(0, 3).map((c) => ({ code: c.code, text: c.title || describeCoupon(c), detail: describeCoupon(c) }));
}
