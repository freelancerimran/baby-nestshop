'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Loader2, Minus, Plus, Search, Trash2, Wand2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { createManualOrder } from '@/actions/orders';
import { DISTRICTS } from '@/lib/bd';
import { areaSuggestions, parsePaste } from '@/lib/paste-parser';
import { cn, money } from '@/lib/utils';

type Hit = { id: string; name: string; variant: string; sku: string; price: number; stock: number; image: string };
type Line = Hit & { qty: number; unitPrice: number };

export function NewOrderModal({ initialOpen, canDiscount, couriers, shipping }: {
  initialOpen: boolean; canDiscount: boolean; couriers: string[]; shipping: { inside: number; outside: number; freeOver: number };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[]>([]);
  const [searching, setSearching] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [paste, setPaste] = useState('');
  const [pasteOpen, setPasteOpen] = useState(true);
  const [pasteRes, setPasteRes] = useState<{ filled: string[]; warnings: string[] } | null>(null);
  const [c, setC] = useState({ name: '', phone: '', email: '', district: 'Dhaka', area: '', address: '', notes: '' });
  const [o, setO] = useState({ channel: 'MESSENGER', status: 'CONFIRMED', paymentMethod: 'COD', paymentStatus: 'UNPAID', trxId: '', courier: 'NONE', discount: 0, shippingFee: 0 });
  const shipTouched = useRef(false);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const discount = Math.min(o.discount || 0, subtotal);
  const total = subtotal - discount + (o.shippingFee || 0);

  useEffect(() => {
    if (shipTouched.current) return;
    const fee = lines.length === 0 ? 0 : shipping.freeOver > 0 && subtotal >= shipping.freeOver ? 0 : c.district === 'Dhaka' ? shipping.inside : shipping.outside;
    setO((x) => ({ ...x, shippingFee: fee }));
  }, [c.district, subtotal, lines.length, shipping]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      setSearching(true);
      try { const r = await fetch(`/api/admin/variants?q=${encodeURIComponent(q)}`); const j = await r.json(); setHits(j.items || []); } catch { setHits([]); }
      setSearching(false);
    }, 250);
    return () => clearTimeout(t);
  }, [q, open]);

  const add = (h: Hit) => setLines((cur) => cur.some((l) => l.id === h.id) ? cur.map((l) => l.id === h.id ? { ...l, qty: Math.min(l.qty + 1, Math.max(h.stock, 1)) } : l) : [...cur, { ...h, qty: 1, unitPrice: h.price }]);
  const patch = (id: string, p: Partial<Line>) => setLines((cur) => cur.map((l) => (l.id === id ? { ...l, ...p } : l)));
  // Quick Paste: parse raw Messenger/WhatsApp text and fill only what was recognised. Every field stays editable.
  function autoFill() {
    const r = parsePaste(paste);
    setC((cur) => ({
      ...cur,
      name: r.name || cur.name,
      phone: r.phone || cur.phone,
      district: r.district && DISTRICTS.includes(r.district) ? r.district : cur.district,
      area: r.area || cur.area,
      address: r.address || cur.address,
      notes: r.extraPhones.length ? [cur.notes, `Alt phone: ${r.extraPhones.join(', ')}`].filter(Boolean).join(' · ') : cur.notes,
    }));
    setPasteRes({ filled: r.filled, warnings: r.warnings });
  }
  const clearPaste = () => { setPaste(''); setPasteRes(null); };

  const reset = () => { setLines([]); setC({ name: '', phone: '', email: '', district: 'Dhaka', area: '', address: '', notes: '' }); setO({ channel: 'MESSENGER', status: 'CONFIRMED', paymentMethod: 'COD', paymentStatus: 'UNPAID', trxId: '', courier: 'NONE', discount: 0, shippingFee: 0 }); shipTouched.current = false; setErr(''); setPaste(''); setPasteRes(null); };
  const close = () => { setOpen(false); if (initialOpen) router.replace('/admin/orders'); };

  async function save() {
    setErr(''); setBusy(true);
    const res = await createManualOrder({
      channel: o.channel, status: o.status, paymentMethod: o.paymentMethod, paymentStatus: o.paymentStatus, trxId: o.trxId,
      customer: { name: c.name, phone: c.phone, email: c.email, address: c.address, area: c.area, district: c.district }, notes: c.notes,
      items: lines.map((l) => ({ variantId: l.id, qty: l.qty, ...(canDiscount && l.unitPrice !== l.price ? { unitPrice: l.unitPrice } : {}) })),
      discount: canDiscount ? Math.round(discount) : 0, shippingFee: Math.round(o.shippingFee || 0), courier: o.courier,
    });
    setBusy(false);
    if (!res.ok) { setErr(res.error); return; }
    reset(); setOpen(false);
    router.replace(`/admin/orders?id=${res.id}`); router.refresh();
  }

  const set = (k: keyof typeof c) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setC({ ...c, [k]: e.target.value });
  const so = (k: keyof typeof o) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setO({ ...o, [k]: e.target.value });
  const grouped = useMemo(() => hits.filter((h) => !lines.some((l) => l.id === h.id)), [hits, lines]);

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn btn-dark btn-sm">+ New order</button>
      <Modal open={open} onClose={close} title="New order" width="max-w-4xl"
        footer={<>
          <span className="mr-auto text-sm text-ink-500">Total <strong className="text-base text-ink-900 tnum">{money(total)}</strong></span>
          <button onClick={close} className="btn btn-outline">Cancel</button>
          <button onClick={save} disabled={busy} className="btn btn-primary">{busy && <Loader2 size={16} className="animate-spin" />} Create order</button>
        </>}>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-sm font-bold">1 · Products</h3>
              <div className="relative">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product, variant or SKU…" className="input pl-9" />
              </div>
              <ul className="mt-2 max-h-44 divide-y divide-ink-100 overflow-y-auto rounded-xl border border-ink-200">
                {searching && <li className="p-3 text-sm text-ink-500">Searching…</li>}
                {!searching && !grouped.length && <li className="p-3 text-sm text-ink-500">No matching products.</li>}
                {grouped.map((h) => (
                  <li key={h.id}>
                    <button type="button" disabled={h.stock <= 0} onClick={() => add(h)} className="flex w-full items-center gap-3 p-2.5 text-left hover:bg-brand-50 disabled:opacity-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={h.image || '/placeholder.svg'} alt="" className="h-9 w-9 rounded-lg object-cover" />
                      <span className="min-w-0 flex-1 text-sm"><span className="block truncate font-medium">{h.name}{h.variant && ` · ${h.variant}`}</span><span className="text-xs text-ink-500 tnum">{money(h.price)} · {h.stock <= 0 ? 'out of stock' : `${h.stock} in stock`}</span></span>
                      <Plus size={16} className="text-brand-700" />
                    </button>
                  </li>
                ))}
              </ul>
              {lines.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {lines.map((l) => (
                    <li key={l.id} className="rounded-xl border border-ink-200 p-3">
                      <div className="flex items-start justify-between gap-2"><p className="text-sm font-medium">{l.name}{l.variant && <span className="text-ink-500"> · {l.variant}</span>}</p><button onClick={() => setLines(lines.filter((x) => x.id !== l.id))} aria-label="Remove" className="text-ink-400 hover:text-red-600"><Trash2 size={15} /></button></div>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <div className="inline-flex items-center rounded-lg border border-ink-200">
                          <button type="button" aria-label="Decrease" onClick={() => patch(l.id, { qty: Math.max(1, l.qty - 1) })} className="p-1.5"><Minus size={14} /></button>
                          <span className="w-8 text-center text-sm font-semibold tnum">{l.qty}</span>
                          <button type="button" aria-label="Increase" disabled={l.qty >= l.stock} onClick={() => patch(l.id, { qty: l.qty + 1 })} className="p-1.5 disabled:opacity-40"><Plus size={14} /></button>
                        </div>
                        <label className="flex items-center gap-1.5 text-xs text-ink-500">Unit ৳
                          <input type="number" min={0} disabled={!canDiscount} value={l.unitPrice} onChange={(e) => patch(l.id, { unitPrice: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className="input w-24 py-1 tnum" />
                        </label>
                        <span className="ml-auto text-sm font-bold tnum">{money(l.unitPrice * l.qty)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="mb-2 text-sm font-bold">3 · Pricing & delivery</h3>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Discount (৳)</label><input type="number" min={0} disabled={!canDiscount} value={o.discount} onChange={(e) => setO({ ...o, discount: Math.max(0, Math.round(Number(e.target.value) || 0)) })} className="input tnum" />{!canDiscount && <p className="help">Needs “custom price / discount” permission.</p>}</div>
                <div><label className="label">Delivery charge (৳)</label><input type="number" min={0} value={o.shippingFee} onChange={(e) => { shipTouched.current = true; setO({ ...o, shippingFee: Math.max(0, Math.round(Number(e.target.value) || 0)) }); }} className="input tnum" /></div>
              </div>
              <dl className="mt-3 space-y-1 rounded-xl bg-ink-50 p-3 text-sm tnum">
                <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{money(subtotal)}</dd></div>
                {discount > 0 && <div className="flex justify-between"><dt className="text-ink-500">Discount</dt><dd>-{money(discount)}</dd></div>}
                <div className="flex justify-between"><dt className="text-ink-500">Delivery</dt><dd>{money(o.shippingFee || 0)}</dd></div>
                <div className="flex justify-between border-t border-ink-200 pt-1.5 font-bold"><dt>Total</dt><dd>{money(total)}</dd></div>
              </dl>
            </section>
          </div>

          <div className="space-y-5">
            <section>
              <h3 className="mb-2 text-sm font-bold">2 · Customer</h3>
              <div className="mb-3 rounded-xl border border-brand-200 bg-brand-50/50">
                <button type="button" onClick={() => setPasteOpen((v) => !v)} aria-expanded={pasteOpen} className="flex w-full items-center justify-between px-3 py-2 text-left text-[13px] font-semibold text-brand-800">
                  <span className="inline-flex items-center gap-1.5"><Wand2 size={15} /> Quick Paste (Messenger / WhatsApp)</span>
                  <ChevronDown size={16} className={cn('transition', pasteOpen && 'rotate-180')} />
                </button>
                {pasteOpen && (
                  <div className="space-y-2 px-3 pb-3">
                    <textarea rows={3} value={paste} onChange={(e) => setPaste(e.target.value)}
                      onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); autoFill(); } }}
                      placeholder={'Paste customer details in any order, e.g.\nMd. Imran\n01712-345678\nHouse 12, Road 5, Dhanmondi, Dhaka'}
                      className="input text-[13px]" />
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={autoFill} disabled={!paste.trim()} className="btn btn-primary btn-sm"><Wand2 size={14} /> Auto-fill</button>
                      <button type="button" onClick={clearPaste} disabled={!paste && !pasteRes} className="btn btn-outline btn-sm">Clear</button>
                      <span className="ml-auto text-[11px] text-ink-500">Ctrl/⌘ + Enter</span>
                    </div>
                    {pasteRes && (
                      <div className="space-y-1 text-xs" aria-live="polite">
                        {pasteRes.filled.length > 0 && <p className="text-sage-700"><b>Filled:</b> {pasteRes.filled.join(' · ')}</p>}
                        {pasteRes.warnings.map((w) => <p key={w} className="text-amber-700">⚠ {w}</p>)}
                        <p className="text-ink-500">Check the fields below — you can edit any of them.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Name *</label><input className="input" value={c.name} onChange={set('name')} /></div>
                <div><label className="label">Phone *</label><input className="input tnum" inputMode="tel" placeholder="01XXXXXXXXX" value={c.phone} onChange={set('phone')} /></div>
                <div><label className="label">District</label><select className="input" value={c.district} onChange={set('district')}>{DISTRICTS.map((d) => <option key={d}>{d}</option>)}</select></div>
                <div><label className="label">Area / Thana</label><input className="input" list="area-suggestions" value={c.area} onChange={set('area')} /><datalist id="area-suggestions">{areaSuggestions(c.district).map((a) => <option key={a} value={a} />)}</datalist></div>
                <div className="col-span-2"><label className="label">Address *</label><textarea rows={2} className="input" value={c.address} onChange={set('address')} /></div>
                <div className="col-span-2"><label className="label">Notes</label><input className="input" value={c.notes} onChange={set('notes')} placeholder="Gift wrap, call before delivery…" /></div>
              </div>
            </section>
            <section>
              <h3 className="mb-2 text-sm font-bold">4 · Order settings</h3>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Order from</label><select className="input" value={o.channel} onChange={so('channel')}>{['MESSENGER', 'WHATSAPP', 'PHONE', 'WEBSITE', 'OTHER'].map((x) => <option key={x} value={x}>{x.charAt(0) + x.slice(1).toLowerCase()}</option>)}</select></div>
                <div><label className="label">Status</label><select className="input" value={o.status} onChange={so('status')}>{['PENDING', 'CONFIRMED', 'PROCESSING'].map((x) => <option key={x} value={x}>{x.charAt(0) + x.slice(1).toLowerCase()}</option>)}</select></div>
                <div><label className="label">Payment method</label><select className="input" value={o.paymentMethod} onChange={so('paymentMethod')}><option value="COD">Cash on Delivery</option><option value="BKASH">bKash</option><option value="NAGAD">Nagad</option></select></div>
                <div><label className="label">Payment status</label><select className="input" value={o.paymentStatus} onChange={so('paymentStatus')}><option value="UNPAID">Unpaid</option><option value="PENDING_VERIFICATION">Verification pending</option><option value="PAID">Paid</option></select></div>
                {o.paymentMethod !== 'COD' && <div className="col-span-2"><label className="label">TrxID (optional)</label><input className="input tnum uppercase" value={o.trxId} onChange={so('trxId')} /></div>}
                <div className="col-span-2"><label className="label">Courier (book later from the order)</label><select className="input" value={o.courier} onChange={so('courier')}><option value="NONE">Not assigned</option>{couriers.map((x) => <option key={x} value={x}>{x.charAt(0) + x.slice(1).toLowerCase()}</option>)}</select></div>
              </div>
              <p className="mt-3 rounded-xl bg-sage-50 p-3 text-xs text-sage-700">Manual orders are saved with source “Admin” and are <strong>never</strong> sent to the Meta Pixel or Conversions API.</p>
            </section>
          </div>
        </div>
        {err && <p role="alert" className={cn('mt-4 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700')}>{err}</p>}
      </Modal>
    </>
  );
}
