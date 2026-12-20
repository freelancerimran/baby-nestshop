'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Gift, Loader2, Lock, Truck } from 'lucide-react';
import { cn, money } from '@/lib/utils';
import type { PublicPayments } from '@/lib/settings';
import type { TierDTO } from '@/lib/landing/types';
import type { LandingAttribution } from '@/lib/landing/attribution';
import { tierSavings } from '@/lib/landing/pricing';
import { eventIds, landingEventParams } from '@/lib/landing/event-ids';
import { useTrack } from '@/components/store/tracking';
import { bundlesInStock, itemsListTotal, trackItems } from '@/lib/landing/combo';
import { checkoutSessionId, firstTime, readAttribution, sessionKey } from './lp-client';

type Data = { landingPageId: string; slug: string; accent: string; title: string; image: string; tier: TierDTO };
type Method = 'COD' | 'BKASH' | 'NAGAD' | 'SSLCOMMERZ';

/** DISTRICTS may be strings or objects – normalise to names without depending on its exact shape. */
function districtNames(list: readonly unknown[]): string[] {
  return list
    .map((d) => {
      if (typeof d === 'string') return d;
      if (d && typeof d === 'object') {
        const o = d as Record<string, unknown>;
        const v = o.name ?? o.en ?? o.label ?? o.value;
        return typeof v === 'string' ? v : '';
      }
      return '';
    })
    .filter(Boolean);
}

export function LandingCheckout({ data, attributionToken, payments, districts, shipping }: {
  data: Data; attributionToken: string; payments: PublicPayments; districts: readonly unknown[];
  shipping: { inside: number; outside: number; freeOver: number };
}) {
  const router = useRouter();
  const { track } = useTrack();
  const { tier } = data;
  const names = useMemo(() => districtNames(districts), [districts]);
  const methods = useMemo(() => {
    const m: { k: Method; label: string; instructions?: string; number?: string }[] = [];
    if (payments.cod.enabled) m.push({ k: 'COD', label: payments.cod.label, instructions: payments.cod.instructions });
    if (payments.bkash.enabled) m.push({ k: 'BKASH', label: payments.bkash.label, instructions: payments.bkash.instructions, number: payments.bkash.number });
    if (payments.nagad.enabled) m.push({ k: 'NAGAD', label: payments.nagad.label, instructions: payments.nagad.instructions, number: payments.nagad.number });
    if (payments.sslcommerz.enabled) m.push({ k: 'SSLCOMMERZ', label: payments.sslcommerz.label });
    return m;
  }, [payments]);

  const [f, setF] = useState({ name: '', phone: '', address: '', district: '', area: '', notes: '', trxId: '', senderNumber: '' });
  const [method, setMethod] = useState<Method | ''>(methods[0]?.k ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  const s = tierSavings(tier, itemsListTotal(tier.items));
  const dhaka = f.district.trim().toLowerCase() === 'dhaka';
  const ship = tier.freeShipping || (shipping.freeOver > 0 && tier.price >= shipping.freeOver) ? 0 : f.district ? (dhaka ? shipping.inside : shipping.outside) : null;
  const total = tier.price + (ship ?? 0);
  const outOfStock = bundlesInStock(tier.items) < 1;
  const m = methods.find((x) => x.k === method);

  // InitiateCheckout: ic_<checkoutSessionId>, stable across reloads of this lp+tier in this session.
  useEffect(() => {
    const eventId = eventIds.initiateCheckout(checkoutSessionId(data.landingPageId, tier.id));
    if (!firstTime(eventId)) return;
    track('InitiateCheckout', { ...landingEventParams({ items: trackItems(tier.items), name: data.title, value: tier.price, landingPageId: data.landingPageId, tierId: tier.id, tierLabel: tier.label }) }, { eventId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tier.id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setErr('');
    if (!method) return setErr('No payment method is available right now. Please contact us.');
    setBusy(true);
    try {
      const stored = readAttribution(data.landingPageId);
      const attribution: LandingAttribution = { ...(stored ?? {}), token: stored?.token || attributionToken || undefined, sessionKey: stored?.sessionKey || sessionKey() };
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer: { name: f.name, phone: f.phone, address: f.address, district: f.district, area: f.area },
          notes: f.notes,
          paymentMethod: method,
          trxId: f.trxId,
          senderNumber: f.senderNumber,
          items: [],
          landing: { landingPageId: data.landingPageId, tierId: tier.id, attribution },
          url: window.location.href,
        }),
      });
      const j: { ok?: boolean; error?: string; number?: string; token?: string; redirectUrl?: string } = await res.json().catch(() => ({}));
      if (!res.ok || !j.ok || !j.number || !j.token) throw new Error(j.error || 'Could not place the order. Please try again.');
      try { sessionStorage.removeItem(`bn_ck_${data.landingPageId}_${tier.id}`); } catch { /* ignore */ }
      if (j.redirectUrl) { window.location.href = j.redirectUrl; return; }
      // Purchase fires once on the order page (po_<orderId>, localStorage flag + capiSentAt).
      router.push(`/order/${encodeURIComponent(j.number)}?k=${encodeURIComponent(j.token)}`);
    } catch (e2) {
      setErr((e2 as Error).message);
      setBusy(false);
    }
  }

  const input = 'w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-ink-900';
  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_400px]" style={{ ['--lp-accent' as string]: data.accent }}>
      {/* Summary (first on mobile) */}
      <aside className="order-first lg:order-last">
        <div className="card space-y-4 p-5 lg:sticky lg:top-28">
          <div className="flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={data.image || '/placeholder.svg'} alt="" className="h-20 w-20 rounded-xl bg-ink-100 object-cover" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="text-ink-900">{data.title}</p>
              <p className="text-ink-500">{tier.isCombo ? 'Combo offer' : tier.label} · <span className="tnum">{tier.items.reduce((n, i) => n + i.qty, 0)}</span> item(s)</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {tier.freeShipping && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] text-emerald-700"><Truck size={11} /> Free delivery</span>}
                {tier.giftText && <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700"><Gift size={11} /> {tier.giftText}</span>}
              </div>
            </div>
          </div>
          {tier.isCombo && (
            <ul className="space-y-2 border-t border-ink-100 pt-3 text-sm">
              {tier.items.map((i) => (
                <li key={i.productId + i.variantId} className="flex items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.image || '/placeholder.svg'} alt="" className="h-10 w-10 rounded-lg bg-ink-100 object-cover" />
                  <span className="min-w-0 flex-1"><span className="block truncate">{i.name}</span>{i.variantName && <span className="block text-xs text-ink-500">{i.variantName}</span>}</span>
                  <span className="text-xs text-ink-500 tnum">× {i.qty}</span>
                </li>
              ))}
            </ul>
          )}
          <dl className="space-y-1.5 border-t border-ink-100 pt-4 text-sm">
            {s.savings > 0 && <div className="flex justify-between text-ink-500"><dt>Regular price</dt><dd className="line-through tnum">{money(s.compare)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-600">Offer price</dt><dd className="tnum">{money(tier.price)}</dd></div>
            {s.savings > 0 && <div className="flex justify-between text-sage-700"><dt>You save</dt><dd className="tnum">{money(s.savings)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-600">Delivery</dt><dd className="tnum">{ship === null ? 'Select district' : ship ? money(ship) : 'Free'}</dd></div>
            <div className="flex justify-between border-t border-ink-100 pt-2 text-base"><dt>Total</dt><dd className="tnum">{money(total)}</dd></div>
          </dl>
          <Link href={`/lp/${data.slug}`} className="block text-center text-xs text-ink-500 underline">Change pack</Link>
        </div>
      </aside>

      <div className="space-y-6">
        <section className="card space-y-4 p-5 sm:p-6">
          <h2 className="text-lg">Delivery details</h2>
          <input className={input} placeholder="Full name" autoComplete="name" required minLength={2} maxLength={80} value={f.name} onChange={set('name')} />
          <input className={input} placeholder="Mobile number (01XXXXXXXXX)" inputMode="tel" autoComplete="tel" required value={f.phone} onChange={set('phone')} />
          <textarea className={input} placeholder="Full address (house, road, area)" rows={2} required minLength={8} maxLength={300} value={f.address} onChange={set('address')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <select className={input} required value={f.district} onChange={set('district')} aria-label="District">
              <option value="">Select district</option>
              {names.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input className={input} placeholder="Area / thana (optional)" maxLength={80} value={f.area} onChange={set('area')} />
          </div>
          <textarea className={input} placeholder="Order note (optional)" rows={2} maxLength={500} value={f.notes} onChange={set('notes')} />
        </section>

        <section className="card space-y-3 p-5 sm:p-6">
          <h2 className="text-lg">Payment</h2>
          {methods.map((x) => (
            <label key={x.k} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border-2 px-4 py-3 text-sm transition', method === x.k ? 'border-[color:var(--lp-accent)] bg-ink-50' : 'border-ink-200')}>
              <input type="radio" name="pay" className="accent-[color:var(--lp-accent)]" checked={method === x.k} onChange={() => setMethod(x.k)} />
              {x.label}
            </label>
          ))}
          {m?.instructions && <p className="rounded-xl bg-ink-50 px-4 py-3 text-xs text-ink-600">{m.number && <span className="mb-1 block text-sm text-ink-900 tnum">Number: {m.number}</span>}{m.instructions}</p>}
          {(method === 'BKASH' || method === 'NAGAD') && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input className={input} placeholder="Transaction ID (TrxID)" required minLength={6} maxLength={40} value={f.trxId} onChange={set('trxId')} />
              <input className={input} placeholder="Sender number" inputMode="tel" maxLength={20} value={f.senderNumber} onChange={set('senderNumber')} />
            </div>
          )}
        </section>

        {err && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{err}</p>}
        <button type="submit" disabled={busy || outOfStock || !methods.length}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-[color:var(--lp-accent)] py-4 text-base text-white transition hover:brightness-110 disabled:opacity-50">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Lock size={16} />}
          {outOfStock ? 'Out of stock' : `Confirm order · ${money(total)}`}
        </button>
      </div>
    </form>
  );
}
