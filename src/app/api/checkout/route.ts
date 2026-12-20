import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { z } from 'zod';
import { db } from '@/lib/db';
import { createOrder, changeOrderStatus } from '@/lib/orders';
import { getSetting } from '@/lib/settings';
import { sendPurchaseCapi } from '@/lib/meta';
import { initSslSession } from '@/lib/sslcommerz';
import { isBdPhone, normalizePhone } from '@/lib/utils';
import { landingHandoffSchema } from '@/lib/landing/attribution';

export const runtime = 'nodejs';

const schema = z.object({
  customer: z.object({
    name: z.string().trim().min(2, 'Enter your full name').max(80),
    phone: z.string().trim().min(6),
    email: z.string().trim().email().optional().or(z.literal('')),
    address: z.string().trim().min(8, 'Enter your full address').max(300),
    area: z.string().trim().max(80).optional(),
    district: z.string().trim().min(2, 'Select your district').max(60),
  }),
  notes: z.string().trim().max(500).optional(),
  paymentMethod: z.enum(['COD', 'BKASH', 'NAGAD', 'SSLCOMMERZ']),
  trxId: z.string().trim().max(40).optional(),
  senderNumber: z.string().trim().max(20).optional(),
  // Landing bundle orders may send no items: the server rebuilds them from the DB tier.
  items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(50) })).max(60).default([]),
  landing: landingHandoffSchema.optional(),
  couponCode: z.string().trim().max(40).optional(),
  url: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid order data' }, { status: 400 });
  const b = parsed.data;
  if (!b.items.length && !b.landing) return NextResponse.json({ error: 'Your cart is empty' }, { status: 400 });

  const phone = normalizePhone(b.customer.phone);
  if (!isBdPhone(phone)) return NextResponse.json({ error: 'Enter a valid mobile number (e.g. 01XXXXXXXXX)' }, { status: 400 });

  const pay = await getSetting('payments');
  const enabled =
    (b.paymentMethod === 'COD' && pay.cod.enabled) ||
    (b.paymentMethod === 'BKASH' && pay.bkash.enabled && pay.bkash.number) ||
    (b.paymentMethod === 'NAGAD' && pay.nagad.enabled && pay.nagad.number) ||
    (b.paymentMethod === 'SSLCOMMERZ' && pay.sslcommerz.enabled && pay.sslcommerz.storeId);
  if (!enabled) return NextResponse.json({ error: 'This payment method is not available right now.' }, { status: 400 });

  if (b.paymentMethod === 'BKASH' || b.paymentMethod === 'NAGAD') {
    const trx = (b.trxId || '').trim().toUpperCase();
    if (trx.length < 6) return NextResponse.json({ error: 'Enter the Transaction ID (TrxID) from your payment.' }, { status: 400 });
    const dup = await db.order.findFirst({ where: { trxId: trx, status: { not: 'CANCELLED' } }, select: { id: true } });
    if (dup) return NextResponse.json({ error: 'This Transaction ID has already been used. Please check it or contact us.' }, { status: 400 });
    b.trxId = trx;
  }

  const ck = cookies();
  const h = headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || '';

  let order;
  try {
    order = await createOrder({
      source: 'STOREFRONT', channel: 'WEBSITE', paymentMethod: b.paymentMethod, trxId: b.trxId, senderNumber: b.senderNumber,
      customer: { ...b.customer, phone, email: b.customer.email || '' }, notes: b.notes, items: b.items, couponCode: b.couponCode, landing: b.landing,
      tracking: { fbp: ck.get('_fbp')?.value, fbc: ck.get('_fbc')?.value, ip, ua: h.get('user-agent') || '', url: b.url },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }

  if (b.paymentMethod === 'SSLCOMMERZ') {
    try {
      const redirectUrl = await initSslSession(order, order.items.length);
      return NextResponse.json({ ok: true, number: order.number, token: order.publicToken, redirectUrl });
    } catch (e) {
      await changeOrderStatus(order.id, 'CANCELLED', null).catch(() => undefined);
      return NextResponse.json({ error: (e as Error).message }, { status: 502 });
    }
  }

  await sendPurchaseCapi(order.id).catch(() => undefined);
  return NextResponse.json({ ok: true, number: order.number, token: order.publicToken });
}
