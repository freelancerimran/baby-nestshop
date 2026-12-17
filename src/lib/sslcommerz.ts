import 'server-only';
import { db } from './db';
import { getSetting } from './settings';
import { sendPurchaseCapi } from './meta';
import { changeOrderStatus } from './orders';
import type { Order } from '@prisma/client';

const host = (sandbox: boolean) => (sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com');
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

export async function initSslSession(order: Order, itemsCount: number) {
  const { sslcommerz: c } = await getSetting('payments');
  if (!c.enabled || !c.storeId || !c.storePassword) throw new Error('SSLCommerz is not configured.');
  const base = `${siteUrl()}/api/payments/sslcommerz`;
  const form = new URLSearchParams({
    store_id: c.storeId, store_passwd: c.storePassword, total_amount: String(order.total), currency: 'BDT',
    tran_id: order.number, success_url: `${base}/success`, fail_url: `${base}/fail`, cancel_url: `${base}/cancel`, ipn_url: `${base}/ipn`,
    cus_name: order.customerName, cus_email: order.email || 'noemail@babynest.local', cus_add1: order.address.slice(0, 100),
    cus_city: order.district || 'Dhaka', cus_country: 'Bangladesh', cus_phone: order.phone, shipping_method: 'NO',
    product_name: `Order ${order.number}`, product_category: 'General', product_profile: 'general', num_of_item: String(itemsCount),
  });
  const res = await fetch(`${host(c.sandbox)}/gwprocess/v4/api.php`, { method: 'POST', body: form, cache: 'no-store' });
  const data = await res.json().catch(() => null);
  if (!data?.GatewayPageURL) throw new Error(`SSLCommerz: ${data?.failedreason || 'could not start payment'}`);
  return String(data.GatewayPageURL);
}

/** Validates a payment with SSLCommerz and marks the order paid (idempotent). */
export async function confirmSslPayment(valId: string, tranId: string) {
  const { sslcommerz: c } = await getSetting('payments');
  const order = await db.order.findUnique({ where: { number: tranId } });
  if (!order || order.paymentMethod !== 'SSLCOMMERZ') return null;
  if (order.paymentStatus === 'PAID') return order;
  const url = `${host(c.sandbox)}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(c.storeId)}&store_passwd=${encodeURIComponent(c.storePassword)}&format=json`;
  const res = await fetch(url, { cache: 'no-store' });
  const v = await res.json().catch(() => null);
  const valid = v && (v.status === 'VALID' || v.status === 'VALIDATED') && v.tran_id === order.number && Math.round(Number(v.currency_amount || v.amount)) >= order.total;
  if (!valid) return null;
  const updated = await db.order.update({
    where: { id: order.id },
    data: { paymentStatus: 'PAID', gatewayRef: String(v.bank_tran_id || valId), status: order.status === 'PENDING' ? 'CONFIRMED' : order.status },
  });
  await db.orderEvent.create({ data: { orderId: order.id, type: 'PAYMENT', message: `SSLCommerz payment validated (${v.card_type || 'gateway'}, ref ${v.bank_tran_id || valId})` } });
  await sendPurchaseCapi(order.id).catch(() => undefined);
  return updated;
}

export async function failSslPayment(tranId: string, reason: string) {
  const order = await db.order.findUnique({ where: { number: tranId } });
  if (!order || order.paymentMethod !== 'SSLCOMMERZ' || order.paymentStatus === 'PAID') return order;
  if (order.status !== 'CANCELLED') await changeOrderStatus(order.id, 'CANCELLED', null).catch(() => undefined);
  const updated = await db.order.update({ where: { id: order.id }, data: { paymentStatus: 'FAILED' } });
  await db.orderEvent.create({ data: { orderId: order.id, type: 'PAYMENT', message: `Online payment ${reason}; order cancelled and stock released` } });
  return updated;
}
