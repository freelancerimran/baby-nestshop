'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { saveShipment } from '@/actions/shipments';
import { landedCosts } from '@/lib/finance-calc';
import { money, num, pct } from '@/lib/utils';

type Item = { variantId: string; name: string; variant: string; image: string; price: number; qty: number; unitCost: number };
type Init = { id?: string; ref: string; supplier: string; source: string; date: string; status: 'DRAFT' | 'ORDERED'; shippingCost: number; otherCost: number; notes: string; items: Item[] };
type Hit = { id: string; name: string; variant: string; image: string; price: number; cost: number };
const n = (v: string) => Math.max(0, Math.round(Number(v) || 0));

export function ShipmentForm({ initial }: { initial: Init }) {
  const router = useRouter();
  const [s, setS] = useState<Init>(initial);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    const t = setTimeout(async () => {
      try { const r = await fetch(`/api/admin/variants?q=${encodeURIComponent(q)}`); setHits((await r.json()).items ?? []); } catch { setHits([]); }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const extra = s.shippingCost + s.otherCost;
  const landed = landedCosts(s.items, extra);
  const purchase = s.items.reduce((t, i) => t + i.qty * i.unitCost, 0);
  const total = purchase + extra;
  const revenue = s.items.reduce((t, i) => t + i.qty * i.price, 0);
  const profit = revenue - total;
  const units = s.items.reduce((t, i) => t + i.qty, 0);

  const add = (h: Hit) => setS((c) => c.items.some((i) => i.variantId === h.id) ? c : { ...c, items: [...c.items, { variantId: h.id, name: h.name, variant: h.variant, image: h.image, price: h.price, qty: 1, unitCost: h.cost }] });
  const patch = (idx: number, p: Partial<Item>) => setS({ ...s, items: s.items.map((x, k) => (k === idx ? { ...x, ...p } : x)) });

  async function save(status: 'DRAFT' | 'ORDERED', receiveNow = false) {
    if (receiveNow && !confirm(`Receive this shipment? Stock will increase by ${units} units and cannot be undone here.`)) return;
    setBusy(receiveNow ? 'receive' : status); setErr('');
    const r = await saveShipment({ id: s.id, ref: s.ref, supplier: s.supplier, source: s.source, date: s.date, status, shippingCost: s.shippingCost, otherCost: s.otherCost, notes: s.notes, items: s.items.map((i) => ({ variantId: i.variantId, qty: i.qty, unitCost: i.unitCost })), receiveNow });
    setBusy('');
    if (!r.ok) { setErr(r.error); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    router.push(`/admin/shipments/${r.id}`); router.refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Shipment details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Reference / invoice no. *</label><input className="input" value={s.ref} onChange={(e) => setS({ ...s, ref: e.target.value })} placeholder="e.g. SHP-2026-001" /></div>
            <div><label className="label">Date *</label><input type="date" className="input tnum" value={s.date} onChange={(e) => setS({ ...s, date: e.target.value })} /></div>
            <div><label className="label">Supplier *</label><input className="input" value={s.supplier} onChange={(e) => setS({ ...s, supplier: e.target.value })} /></div>
            <div><label className="label">Source location</label><input className="input" value={s.source} onChange={(e) => setS({ ...s, source: e.target.value })} placeholder="e.g. Guangzhou, China" /></div>
            <div><label className="label">Shipping / freight cost (৳)</label><input type="number" min={0} className="input tnum" value={s.shippingCost} onChange={(e) => setS({ ...s, shippingCost: n(e.target.value) })} /></div>
            <div><label className="label">Customs, handling & other (৳)</label><input type="number" min={0} className="input tnum" value={s.otherCost} onChange={(e) => setS({ ...s, otherCost: n(e.target.value) })} /></div>
            <div className="sm:col-span-2"><label className="label">Notes</label><textarea rows={2} className="input" value={s.notes} onChange={(e) => setS({ ...s, notes: e.target.value })} /></div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Products in this shipment</h2>
          <div className="relative"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input className="input pl-9" placeholder="Search catalog to add a product or variant…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <ul className="mt-2 max-h-48 divide-y divide-ink-100 overflow-y-auto rounded-xl border border-ink-200">
            {hits.filter((h) => !s.items.some((i) => i.variantId === h.id)).map((h) => (
              <li key={h.id}><button type="button" onClick={() => add(h)} className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-brand-50">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={h.image || '/placeholder.svg'} alt="" className="h-9 w-9 rounded-lg object-cover" />
                <span className="flex-1 text-sm"><span className="block font-medium">{h.name}{h.variant && ` · ${h.variant}`}</span><span className="text-xs text-ink-500 tnum">Sells at {money(h.price)} · current cost {money(h.cost)}</span></span><Plus size={16} className="text-brand-700" /></button></li>
            ))}
            {!hits.length && <li className="p-3 text-sm text-ink-500">No matching products. Create the product first in Products.</li>}
          </ul>

          {s.items.length > 0 && (
            <div className="mt-4 overflow-x-auto"><table className="tbl">
              <thead><tr><th>Product</th><th className="w-24">Qty</th><th className="w-32">Unit cost (৳)</th><th>Landed unit</th><th>Sells at</th><th>Line profit</th><th /></tr></thead>
              <tbody>{s.items.map((i, k) => (
                <tr key={i.variantId}>
                  <td className="font-medium">{i.name}{i.variant && <span className="text-ink-500"> · {i.variant}</span>}</td>
                  <td><input type="number" min={1} className="input py-1.5 tnum" value={i.qty} onChange={(e) => patch(k, { qty: Math.max(1, n(e.target.value)) })} /></td>
                  <td><input type="number" min={0} className="input py-1.5 tnum" value={i.unitCost} onChange={(e) => patch(k, { unitCost: n(e.target.value) })} /></td>
                  <td className="tnum">{money(landed[k])}</td><td className="tnum">{money(i.price)}</td>
                  <td className={`tnum font-semibold ${i.price - landed[k] < 0 ? 'text-red-600' : 'text-sage-700'}`}>{money((i.price - landed[k]) * i.qty)}</td>
                  <td><button className="text-ink-400 hover:text-red-600" aria-label="Remove" onClick={() => setS({ ...s, items: s.items.filter((_, x) => x !== k) })}><Trash2 size={16} /></button></td>
                </tr>))}</tbody></table></div>
          )}
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-20 xl:h-fit">
        <section className="card space-y-2.5 p-5 text-sm tnum">
          <h2 className="mb-1 font-semibold">Finance summary</h2>
          <Row k="Units" v={num(units)} /><Row k="Product cost" v={money(purchase)} /><Row k="Shipping & other" v={money(extra)} />
          <Row k="Total landed cost" v={money(total)} bold /><div className="border-t border-ink-100" />
          <Row k="Expected revenue" v={money(revenue)} /><Row k="Est. gross profit" v={money(profit)} bold tone={profit < 0 ? 'text-red-600' : 'text-sage-700'} /><Row k="Margin" v={pct(revenue > 0 ? (profit / revenue) * 100 : 0)} />
          <p className="pt-1 text-xs text-ink-500">Shipping and other costs are spread across lines in proportion to their purchase value.</p>
        </section>
        <div className="flex flex-col gap-2">
          <button disabled={!!busy || !s.items.length} onClick={() => save('DRAFT', true)} className="btn btn-primary py-3">{busy === 'receive' && <Loader2 size={16} className="animate-spin" />} Save & receive stock</button>
          <button disabled={!!busy || !s.items.length} onClick={() => save('ORDERED')} className="btn btn-outline">{busy === 'ORDERED' && <Loader2 size={16} className="animate-spin" />} Save as “on the way”</button>
          <button disabled={!!busy} onClick={() => save('DRAFT')} className="btn btn-ghost">{busy === 'DRAFT' && <Loader2 size={16} className="animate-spin" />} Save draft</button>
        </div>
      </aside>
    </div>
  );
}
const Row = ({ k, v, bold, tone }: { k: string; v: string; bold?: boolean; tone?: string }) => (
  <div className={`flex justify-between ${bold ? 'text-base font-bold' : ''}`}><span className={bold ? '' : 'text-ink-500'}>{k}</span><span className={tone}>{v}</span></div>
);
