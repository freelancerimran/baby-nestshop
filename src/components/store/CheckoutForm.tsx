'use client';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Lock, Tag, X } from 'lucide-react';
import { useCart } from './cart';
import { useTrack } from './tracking';
import { cn, money } from '@/lib/utils';
import type { PublicPayments } from '@/lib/settings';

type Method = 'COD' | 'BKASH' | 'NAGAD' | 'SSLCOMMERZ';

export function CheckoutForm({ payments, districts, shipping }: {
  payments: PublicPayments; districts: string[]; shipping: { inside: number; outside: number; freeOver: number };
}) {
  const router = useRouter();
  const { lines, subtotal, ready, clear, sync } = useCart();
  const { track } = useTrack();
  const [f, setF] = useState({ name: '', phone: '', email: '', district: '', area: '', address: '', notes: '', trxId: '', senderNumber: '' });
  const methods = useMemo(() => ([
    payments.cod.enabled && { id: 'COD' as Method, label: payments.cod.label, hint: payments.cod.instructions },
    payments.bkash.enabled && { id: 'BKASH' as Method, label: payments.bkash.label, hint: 'Send money, then enter your TrxID' },
    payments.nagad.enabled && { id: 'NAGAD' as Method, label: payments.nagad.label, hint: 'Send money, then enter your TrxID' },
    payments.sslcommerz.enabled && { id: 'SSLCOMMERZ' as Method, label: payments.sslcommerz.label, hint: 'Pay securely online' },
  ].filter(Boolean) as { id: Method; label: string; hint: string }[]), [payments]);
  const [method, setMethod] = useState<Method>(methods[0]?.id ?? 'COD');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; label: string; discount: number; shippingDiscount: number } | null>(null);
  const [cErr, setCErr] = useState('');
  const [cBusy, setCBusy] = useState(false);
  const synced = useRef(false);
  const tracked = useRef(false);

  useEffect(() => {
    if (!ready || synced.current || !lines.length) return;
    synced.current = true;
    fetch('/api/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: lines.map((l) => l.variantId) }) })
      .then((r) => r.json()).then((j) => sync(j.info || {})).catch(() => undefined);
  }, [ready, lines, sync]);

  useEffect(() => {
    if (!ready || tracked.current || !lines.length) return;
    tracked.current = true;
    track('InitiateCheckout', {
      content_ids: lines.map((l) => l.productId), content_type: 'product', num_items: lines.reduce((s, l) => s + l.qty, 0),
      contents: lines.map((l) => ({ id: l.productId, quantity: l.qty, item_price: l.price })), value: subtotal, currency: 'BDT',
    });
  }, [ready, lines, subtotal, track]);

  const checkCoupon = async (code: string, silent = false) => {
    if (!code.trim()) return;
    if (!silent) { setCBusy(true); setCErr(''); }
    try {
      const r = await fetch('/api/coupon/validate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })), district: f.district, phone: f.phone }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Invalid coupon.');
      setCoupon({ code: j.code, label: j.label, discount: j.discount, shippingDiscount: j.shippingDiscount });
      if (!silent) { setCouponInput(''); if (j.needsDistrict) setCErr('Select your district to see the delivery discount.'); }
    } catch (x) {
      if (silent) { setCoupon(null); setCErr((x as Error).message); } else setCErr((x as Error).message);
    } finally { if (!silent) setCBusy(false); }
  };
  const couponCode = coupon?.code;
  const sig = lines.map((l) => `${l.variantId}:${l.qty}`).join(',');
  useEffect(() => { if (couponCode) checkCoupon(couponCode, true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sig, f.district, f.phone.length >= 11 ? f.phone : '']);

  const ship = !f.district ? 0 : shipping.freeOver > 0 && subtotal >= shipping.freeOver ? 0 : f.district === 'Dhaka' ? shipping.inside : shipping.outside;
  const shipDisc = Math.min(coupon?.shippingDiscount ?? 0, ship);
  const discount = Math.min(coupon?.discount ?? 0, subtotal);
  const total = subtotal - discount + ship - shipDisc;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const cur = payments[method === 'BKASH' ? 'bkash' : method === 'NAGAD' ? 'nagad' : method === 'COD' ? 'cod' : 'sslcommerz'];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name: f.name, phone: f.phone, email: f.email, address: f.address, area: f.area, district: f.district },
          notes: f.notes, paymentMethod: method, trxId: f.trxId, senderNumber: f.senderNumber,
          items: lines.map((l) => ({ variantId: l.variantId, qty: l.qty })), couponCode: coupon?.code, url: window.location.href,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || 'Could not place your order.');
      clear();
      if (j.redirectUrl) window.location.href = j.redirectUrl;
      else router.push(`/order/${j.number}?k=${j.token}`);
    } catch (x) {
      setErr((x as Error).message); setBusy(false);
    }
  }

  if (!ready) return <p className="py-16 text-center text-ink-500">Loading…</p>;
  if (!lines.length) return (
    <div className="py-16 text-center"><p className="text-lg font-semibold">Your cart is empty</p><Link href="/shop" className="btn btn-primary mt-5">Browse products</Link></div>
  );

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_400px]">
      <div className="space-y-6">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Delivery details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="name">Full name *</label><input id="name" required autoComplete="name" className="input" value={f.name} onChange={set('name')} /></div>
            <div><label className="label" htmlFor="phone">Mobile number *</label><input id="phone" required inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" className="input tnum" value={f.phone} onChange={set('phone')} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="email">Email (optional)</label><input id="email" type="email" autoComplete="email" className="input" value={f.email} onChange={set('email')} /></div>
            <div><label className="label" htmlFor="district">District *</label>
              <select id="district" required className="input" value={f.district} onChange={set('district')} autoComplete="address-level1">
                <option value="">Select district</option>{districts.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div><label className="label" htmlFor="area">Area / Thana</label><input id="area" className="input" value={f.area} onChange={set('area')} autoComplete="address-level2" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="address">Full address *</label><textarea id="address" required rows={2} className="input" placeholder="House, road, locality" value={f.address} onChange={set('address')} autoComplete="street-address" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="notes">Order note (optional)</label><input id="notes" className="input" value={f.notes} onChange={set('notes')} /></div>
          </div>
        </section>

        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Payment method</h2>
          {methods.length === 0 && <p className="text-sm text-red-600">No payment method is available right now. Please contact us.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {methods.map((m) => (
              <label key={m.id} className={cn('flex cursor-pointer gap-3 rounded-2xl border p-4 transition', method === m.id ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-100' : 'border-ink-200 hover:border-ink-300')}>
                <input type="radio" name="pay" className="mt-1 accent-[#2F746E]" checked={method === m.id} onChange={() => setMethod(m.id)} />
                <span><span className="block font-semibold">{m.label}</span><span className="text-xs text-ink-500">{m.hint}</span></span>
              </label>
            ))}
          </div>
          {(method === 'BKASH' || method === 'NAGAD') && 'number' in cur && (
            <div className="space-y-4 rounded-2xl bg-sun-100/60 p-4 sm:p-5">
              <div>
                <p className="text-sm text-ink-700">Send <strong className="tnum">{money(total)}</strong> via <strong>{method === 'BKASH' ? 'bKash' : 'Nagad'} ({cur.accountType} account)</strong> to:</p>
                <p className="mt-1 select-all text-2xl font-bold tracking-wide tnum">{cur.number}</p>
                <p className="mt-2 text-sm leading-6 text-ink-600">{cur.instructions}</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div><label className="label" htmlFor="trx">Transaction ID (TrxID) *</label><input id="trx" required className="input uppercase tnum" value={f.trxId} onChange={set('trxId')} placeholder="e.g. 9A7B5C3D2E" /></div>
                <div><label className="label" htmlFor="sender">Sender number</label><input id="sender" inputMode="tel" className="input tnum" value={f.senderNumber} onChange={set('senderNumber')} placeholder="The number you paid from" /></div>
              </div>
              <p className="text-xs text-ink-600">Your order will be confirmed after our team verifies the payment. We may call you to confirm.</p>
            </div>
          )}
          {method === 'COD' && <p className="rounded-2xl bg-ink-50 p-4 text-sm text-ink-600">{payments.cod.instructions}</p>}
        </section>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-40">
        <div className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <ul className="max-h-72 space-y-3 overflow-y-auto pr-1">
            {lines.map((l) => (
              <li key={l.variantId} className="flex items-center gap-3">
                <span className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.image || '/placeholder.svg'} alt="" className="h-14 w-14 rounded-xl bg-brand-50 object-cover" />
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink-700 px-1 text-[11px] font-bold text-white tnum">{l.qty}</span>
                </span>
                <span className="min-w-0 flex-1 text-sm"><span className="line-clamp-1 font-medium">{l.name}</span>{l.variant && <span className="text-xs text-ink-500">{l.variant}</span>}</span>
                <span className="text-sm font-semibold tnum">{money(l.price * l.qty)}</span>
              </li>
            ))}
          </ul>
          <div className="border-t border-ink-100 pt-4">
            {coupon ? (
              <div className="flex items-center gap-2 rounded-xl bg-sage-100 px-3 py-2 text-sm text-sage-700">
                <Tag size={15} /><span className="min-w-0 flex-1"><b className="tnum">{coupon.code}</b> <span className="text-xs">· {coupon.label}</span></span>
                <button type="button" onClick={() => { setCoupon(null); setCErr(''); }} aria-label="Remove coupon" className="rounded-full p-1 hover:bg-white/60"><X size={14} /></button>
              </div>
            ) : (
              <div className="flex gap-2">
                <input aria-label="Coupon code" className="input uppercase tnum" placeholder="Coupon code" value={couponInput} onChange={(e) => setCouponInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); checkCoupon(couponInput); } }} />
                <button type="button" onClick={() => checkCoupon(couponInput)} disabled={cBusy || !couponInput.trim()} className="btn btn-outline shrink-0">{cBusy ? <Loader2 className="animate-spin" size={16} /> : 'Apply'}</button>
              </div>
            )}
            {cErr && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{cErr}</p>}
          </div>
          <dl className="space-y-2 border-t border-ink-100 pt-4 text-sm">
            <div className="flex justify-between"><dt className="text-ink-600">Subtotal</dt><dd className="tnum">{money(subtotal)}</dd></div>
            {discount > 0 && <div className="flex justify-between text-sage-700"><dt>Coupon discount</dt><dd className="tnum">-{money(discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-600">Delivery</dt><dd className="tnum">{!f.district ? 'Select district' : ship - shipDisc === 0 ? 'Free' : <>{shipDisc > 0 && <s className="mr-1.5 text-ink-400">{money(ship)}</s>}{money(ship - shipDisc)}</>}</dd></div>
            <div className="flex justify-between border-t border-ink-100 pt-3 text-lg font-bold"><dt>Total</dt><dd className="tnum text-brand-700">{money(total)}</dd></div>
          </dl>
          {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
          <button disabled={busy || !methods.length} className="btn btn-primary w-full py-3.5 text-base">
            {busy ? <Loader2 className="animate-spin" size={18} /> : <Lock size={16} />} {busy ? 'Placing order…' : method === 'SSLCOMMERZ' ? 'Pay securely' : 'Place order'}
          </button>
          <p className="text-center text-xs text-ink-500">By placing your order you agree to our <Link href="/terms-and-conditions" className="underline">Terms</Link> and <Link href="/cancellation-refund-policy" className="underline">Return policy</Link>.</p>
        </div>
      </aside>
    </form>
  );
}
