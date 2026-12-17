'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { can } from '@/lib/permissions';
import { addOrderNote, changeOrderStatus, createOrder, setPaymentVerified, setPaymentStatus, PAYMENT_STATUSES } from '@/lib/orders';
import { syncShippedOrders } from '@/lib/courier-sync';
import { bookParcel, trackParcel } from '@/lib/couriers';
import { isBdPhone, normalizePhone } from '@/lib/utils';
import { guard } from './_guard';

const manualSchema = z.object({
  channel: z.enum(['MESSENGER', 'WHATSAPP', 'PHONE', 'WEBSITE', 'OTHER']),
  status: z.enum(['PENDING', 'CONFIRMED', 'PROCESSING']),
  paymentMethod: z.enum(['COD', 'BKASH', 'NAGAD', 'SSLCOMMERZ', 'EPAY']),
  paymentStatus: z.enum(['UNPAID', 'PENDING_VERIFICATION', 'PAID']),
  trxId: z.string().trim().max(40).optional(),
  customer: z.object({
    name: z.string().trim().min(2, 'Enter the customer name'), phone: z.string().trim().min(6, 'Enter a phone number'),
    email: z.string().trim().optional(), address: z.string().trim().min(5, 'Enter the delivery address'),
    area: z.string().trim().optional(), district: z.string().trim().optional(),
  }),
  notes: z.string().trim().max(500).optional(),
  items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1), unitPrice: z.number().int().min(0).optional() })).min(1, 'Add at least one product'),
  discount: z.number().int().min(0).default(0),
  shippingFee: z.number().int().min(0).default(0),
  courier: z.enum(['NONE', 'STEADFAST', 'PATHAO', 'REDX', 'MOCK']).default('NONE'),
});

/** Manual / Messenger / phone orders. Source = ADMIN, so the Meta Pixel and Conversions API are never triggered. */
export async function createManualOrder(input: unknown) {
  return guard('orders.create', async (u) => {
    const p = manualSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0]?.message || 'Invalid order');
    const b = p.data;
    const canPrice = can(u, 'orders.discount');
    if (!canPrice && (b.discount > 0 || b.items.some((i) => i.unitPrice !== undefined))) throw new Error('You do not have permission to change prices or add discounts.');
    const phone = normalizePhone(b.customer.phone);
    if (!isBdPhone(phone)) throw new Error('Enter a valid mobile number (01XXXXXXXXX).');
    if ((b.paymentMethod === 'BKASH' || b.paymentMethod === 'NAGAD') && b.paymentStatus === 'PAID' && !can(u, 'orders.verify_payment'))
      throw new Error('You do not have permission to mark payments as received.');
    const o = await createOrder({
      source: 'ADMIN', channel: b.channel, status: b.status, paymentMethod: b.paymentMethod, paymentStatus: b.paymentStatus, trxId: b.trxId,
      customer: { ...b.customer, phone }, notes: b.notes, items: b.items, discount: b.discount, shippingFee: b.shippingFee,
      courier: b.courier, createdById: u.id, allowPriceOverride: canPrice,
    });
    return { id: o.id, number: o.number };
  });
}

export async function updateOrderStatus(id: string, status: string) {
  const bad = status === 'CANCELLED' || status === 'RETURNED';
  return guard(bad ? 'orders.cancel' : 'orders.edit', async (u) => {
    if (!['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'].includes(status)) throw new Error('Invalid status');
    await changeOrderStatus(id, status as never, u.id);
    return {};
  });
}

export async function verifyPayment(id: string, ok: boolean) {
  return guard('orders.verify_payment', async (u) => { await setPaymentVerified(id, ok, u.id); return {}; });
}

export async function changePaymentStatus(id: string, status: string) {
  return guard('orders.verify_payment', async (u) => {
    if (!(PAYMENT_STATUSES as readonly string[]).includes(status)) throw new Error('Invalid payment status');
    await setPaymentStatus(id, status as never, u.id);
    return {};
  });
}

/** "Sync all shipped parcels now" button – same job the scheduled cron runs. */
export async function syncAllCouriers() {
  return guard('orders.courier', async () => {
    const r = await syncShippedOrders(100);
    return { summary: `Checked ${r.checked} parcel${r.checked === 1 ? '' : 's'} · ${r.delivered} delivered · ${r.returned} returned · ${r.failed} failed` };
  });
}

export async function addNote(id: string, text: string) {
  return guard('orders.edit', async (u) => {
    if (!text.trim()) throw new Error('Write a note first.');
    await addOrderNote(id, text.trim().slice(0, 500), u.id);
    return {};
  });
}

export async function updateOrderDetails(id: string, d: { customerName: string; phone: string; address: string; area: string; district: string; notes: string }) {
  return guard('orders.edit', async (u) => {
    const phone = normalizePhone(d.phone);
    if (!isBdPhone(phone)) throw new Error('Enter a valid mobile number.');
    if (d.customerName.trim().length < 2 || d.address.trim().length < 5) throw new Error('Name and address are required.');
    await db.order.update({ where: { id }, data: { customerName: d.customerName.trim(), phone, address: d.address.trim(), area: d.area.trim(), district: d.district.trim(), notes: d.notes.trim() } });
    await addOrderNote(id, 'Customer / delivery details edited', u.id);
    return {};
  });
}

export async function bookCourier(id: string, provider: string) {
  return guard('orders.courier', async (u) => {
    const order = await db.order.findUnique({ where: { id } });
    if (!order) throw new Error('Order not found.');
    if (['CANCELLED', 'RETURNED', 'DELIVERED'].includes(order.status)) throw new Error('This order can no longer be booked.');
    if (order.consignmentId) throw new Error('A parcel is already booked for this order.');
    if (!['STEADFAST', 'PATHAO', 'REDX', 'MOCK'].includes(provider)) throw new Error('Choose a courier.');
    const r = await bookParcel(order, provider as never);
    await db.order.update({
      where: { id },
      data: { courier: provider as never, consignmentId: r.consignmentId, trackingCode: r.trackingCode, courierStatus: r.status, status: order.status === 'PENDING' || order.status === 'CONFIRMED' || order.status === 'PROCESSING' ? 'SHIPPED' : order.status },
    });
    await db.orderEvent.create({ data: { orderId: id, type: 'COURIER', message: `Parcel booked with ${provider} (${r.consignmentId})`, userId: u.id } });
    return {};
  });
}

export async function syncCourier(id: string) {
  return guard('orders.courier', async (u) => {
    const order = await db.order.findUnique({ where: { id } });
    if (!order) throw new Error('Order not found.');
    const t = await trackParcel(order);
    if (t.status !== order.courierStatus) {
      await db.order.update({ where: { id }, data: { courierStatus: t.status } });
      await db.orderEvent.create({ data: { orderId: id, type: 'COURIER', message: `Courier status: ${t.status}`, userId: u.id } });
    }
    if (t.mapped && order.status === 'SHIPPED') await changeOrderStatus(id, t.mapped, u.id);
    return {};
  });
}

export async function clearCourierBooking(id: string) {
  return guard('orders.courier', async (u) => {
    const o = await db.order.findUnique({ where: { id } });
    if (!o?.consignmentId) throw new Error('No booking to clear.');
    await db.order.update({ where: { id }, data: { courier: 'NONE', consignmentId: '', trackingCode: '', courierStatus: '' } });
    await addOrderNote(id, `Courier booking ${o.consignmentId} unlinked (cancel the parcel in the courier portal if needed)`, u.id);
    return {};
  });
}
