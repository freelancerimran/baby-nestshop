import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { PurchaseOnMount } from '@/components/store/tracking';
import { sendPurchaseCapi } from '@/lib/meta';
import { money, PAYMENT_LABEL } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order confirmation', robots: { index: false } };

export default async function OrderDone({ params, searchParams }: { params: { number: string }; searchParams: { k?: string } }) {
  const o = await db.order.findUnique({ where: { number: params.number }, include: { items: true, bundleTier: { select: { label: true } } } });
  if (!o || !searchParams.k || o.publicToken !== searchParams.k) notFound();
  const store = await getSetting('store');
  const failed = o.status === 'CANCELLED' || o.paymentStatus === 'FAILED';
  const pending = o.paymentStatus === 'PENDING_VERIFICATION';
  // Pixel Purchase: storefront orders only (never admin-created), and only when payment is settled/expected.
  const fire = o.source === 'STOREFRONT' && !failed && (['COD', 'BKASH', 'NAGAD'].includes(o.paymentMethod) || o.paymentStatus === 'PAID');
  // Safety net: if the CAPI call at checkout failed or was skipped, retry once here. It is idempotent (capiSentAt) and
  // Meta also de-duplicates on event_id, so this can never double-count. Admin-created orders never get here (source check).
  if (fire && !o.capiSentAt) await sendPurchaseCapi(o.id).catch(() => undefined);
  const parts = o.customerName.trim().split(/\s+/);
  const ph = o.phone.replace(/\D/g, '');
  const matching: Record<string, string> = {
    ...(o.email ? { em: o.email.trim().toLowerCase() } : {}),
    ...(ph ? { ph: ph.startsWith('880') ? ph : ph.startsWith('0') ? `880${ph.slice(1)}` : ph, external_id: o.phone } : {}),
    ...(parts[0] ? { fn: parts[0].toLowerCase() } : {}),
    ...(parts.length > 1 ? { ln: parts[parts.length - 1].toLowerCase() } : {}),
    ...(o.district ? { ct: o.district.toLowerCase().replace(/[^a-z]/g, '') } : {}),
    country: 'bd',
  };
  return (
    <div className="container-x max-w-3xl py-10 sm:py-14">
      {fire && (
        <PurchaseOnMount orderNumber={o.number} eventId={o.eventId} matching={matching} data={{
          currency: 'BDT', value: o.total, content_type: 'product', order_id: o.number, content_ids: o.items.map((i) => i.productId || i.id),
          contents: o.items.map((i) => ({ id: i.productId || i.id, quantity: i.qty, item_price: i.unitPrice })), num_items: o.items.reduce((s, i) => s + i.qty, 0),
          ...(o.landingPageId ? { landing_page_id: o.landingPageId } : {}),
          ...(o.bundleTierId ? { tier_id: o.bundleTierId, tier_label: o.bundleTier?.label ?? '' } : {}),
        }} />
      )}
      <div className="card p-6 text-center sm:p-10">
        {failed ? <XCircle className="mx-auto text-red-500" size={52} /> : pending ? <Clock className="mx-auto text-amber-500" size={52} /> : <CheckCircle2 className="mx-auto text-sage-600" size={52} />}
        <h1 className="mt-4 font-display text-3xl font-semibold">{failed ? 'Payment not completed' : 'Thank you for your order!'}</h1>
        <p className="mt-2 text-ink-600">
          {failed ? 'Your order was not placed. No money was taken. You can try again.'
            : pending ? 'We received your payment details. Our team will verify your TrxID and confirm your order shortly.'
            : 'We have received your order and will contact you soon to confirm delivery.'}
        </p>
        <p className="mt-4 inline-block rounded-full bg-brand-50 px-4 py-1.5 text-sm font-semibold text-brand-800">Order <span className="tnum">{o.number}</span></p>
      </div>
      <div className="card mt-6 space-y-5 p-6">
        <ul className="divide-y divide-ink-100">
          {o.items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-3 first:pt-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.image || '/placeholder.svg'} alt="" className="h-14 w-14 rounded-xl bg-ink-100 object-cover" />
              <div className="min-w-0 flex-1 text-sm"><p className="font-medium">{i.name}</p><p className="text-xs text-ink-500">{i.variantName && `${i.variantName} · `}Qty <span className="tnum">{i.qty}</span></p></div>
              <span className="font-semibold tnum">{money(i.unitPrice * i.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1.5 border-t border-ink-100 pt-4 text-sm">
          <div className="flex justify-between"><dt className="text-ink-600">Subtotal</dt><dd className="tnum">{money(o.subtotal)}</dd></div>
          {o.discount > 0 && <div className="flex justify-between text-sage-700"><dt>Discount{o.couponCode ? ` (${o.couponCode})` : ''}</dt><dd className="tnum">-{money(o.discount)}</dd></div>}
          <div className="flex justify-between"><dt className="text-ink-600">Delivery</dt><dd className="tnum">{o.shippingFee ? money(o.shippingFee) : 'Free'}</dd></div>
          <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd className="tnum">{money(o.total)}</dd></div>
        </dl>
        <div className="grid gap-4 border-t border-ink-100 pt-4 text-sm sm:grid-cols-2">
          <div><p className="font-semibold">Deliver to</p><p className="text-ink-600">{o.customerName}<br /><span className="tnum">{o.phone}</span><br />{[o.address, o.area, o.district].filter(Boolean).join(', ')}</p></div>
          <div><p className="font-semibold">Payment</p><p className="text-ink-600">{PAYMENT_LABEL[o.paymentMethod]}{o.trxId && <><br />TrxID: <span className="tnum">{o.trxId}</span></>}</p></div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/shop" className="btn btn-primary">Continue shopping</Link>
        <Link href={`/track?number=${o.number}`} className="btn btn-outline">Track order</Link>
      </div>
      <p className="mt-6 text-center text-sm text-ink-500">Questions? Call <a href={`tel:${store.phone.replace(/\s/g, '')}`} className="font-semibold tnum text-brand-700">{store.phone}</a></p>
    </div>
  );
}
