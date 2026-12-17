'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Copy, Loader2, Pencil, Plus, Shuffle, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Badge, Empty, Toggle } from '@/components/ui/bits';
import { deleteCoupon, saveCoupon, toggleCoupon } from '@/actions/coupons';

export type CouponRow = {
  id?: string; code: string; title: string; type: 'PERCENT' | 'FIXED' | 'FREE_SHIPPING' | 'SHIPPING_FIXED'; value: number; maxDiscount: number; minSubtotal: number;
  scope: 'ALL' | 'PRODUCTS' | 'CATEGORIES' | 'BRANDS'; targetIds: string[]; startsAt: string; endsAt: string; usageLimit: number; perCustomerLimit: number;
  firstOrderOnly: boolean; showOnStore: boolean; active: boolean; used?: number; given?: number;
};
type Opt = { id: string; name: string };

const blank: CouponRow = { code: '', title: '', type: 'PERCENT', value: 10, maxDiscount: 0, minSubtotal: 0, scope: 'ALL', targetIds: [], startsAt: '', endsAt: '', usageLimit: 0, perCustomerLimit: 0, firstOrderOnly: false, showOnStore: false, active: true };
const TYPES = [
  { v: 'PERCENT', l: 'Percentage off (%)' }, { v: 'FIXED', l: 'Fixed amount off (৳)' },
  { v: 'FREE_SHIPPING', l: 'Free delivery' }, { v: 'SHIPPING_FIXED', l: 'Delivery discount (৳)' },
] as const;
const SCOPES = [{ v: 'ALL', l: 'Whole store' }, { v: 'PRODUCTS', l: 'Specific products' }, { v: 'CATEGORIES', l: 'Specific categories' }, { v: 'BRANDS', l: 'Specific sub-brands' }] as const;
const tk = (n: number) => `৳${n.toLocaleString('en-US')}`;
const toLocal = (iso: string) => (iso ? new Date(Date.parse(iso) + 6 * 3600e3).toISOString().slice(0, 16) : '');
const fmt = (iso: string) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));

const offer = (c: CouponRow) =>
  c.type === 'PERCENT' ? `${c.value}% off${c.maxDiscount ? ` (max ${tk(c.maxDiscount)})` : ''}` : c.type === 'FIXED' ? `${tk(c.value)} off`
    : c.type === 'FREE_SHIPPING' ? 'Free delivery' : `${tk(c.value)} off delivery`;

function status(c: CouponRow) {
  const now = Date.now();
  if (!c.active) return { t: 'Disabled', tone: 'gray' };
  if (c.startsAt && Date.parse(c.startsAt) > now) return { t: 'Scheduled', tone: 'blue' };
  if (c.endsAt && Date.parse(c.endsAt) < now) return { t: 'Expired', tone: 'red' };
  if (c.usageLimit > 0 && (c.used ?? 0) >= c.usageLimit) return { t: 'Used up', tone: 'amber' };
  return { t: 'Active', tone: 'green' };
}

function randomCode() {
  const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = '';
  for (let i = 0; i < 8; i++) s += a[Math.floor(Math.random() * a.length)];
  return s;
}

export function CouponManager({ rows, products, categories, brands }: { rows: CouponRow[]; products: Opt[]; categories: Opt[]; brands: Opt[] }) {
  const router = useRouter();
  const [cur, setCur] = useState<CouponRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [find, setFind] = useState('');
  const names = useMemo(() => Object.fromEntries([...products, ...categories, ...brands].map((o) => [o.id, o.name])), [products, categories, brands]);

  const set = <K extends keyof CouponRow>(k: K, v: CouponRow[K]) => setCur((c) => (c ? { ...c, [k]: v } : c));
  const num = (k: 'value' | 'maxDiscount' | 'minSubtotal' | 'usageLimit' | 'perCustomerLimit') => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Math.max(0, Math.floor(Number(e.target.value) || 0)));
  const opts = cur?.scope === 'PRODUCTS' ? products : cur?.scope === 'CATEGORIES' ? categories : cur?.scope === 'BRANDS' ? brands : [];
  const shown = opts.filter((o) => o.name.toLowerCase().includes(find.toLowerCase()));

  async function save() {
    if (!cur) return;
    setBusy(true); setErr('');
    const res = await saveCoupon(cur);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setCur(null); router.refresh();
  }
  async function remove(c: CouponRow) {
    if (!c.id || !confirm(`Delete coupon ${c.code}? Past orders keep their discount. (Tip: use the switch to just turn it off.)`)) return;
    const res = await deleteCoupon(c.id);
    if (!res.ok) alert(res.error); else router.refresh();
  }
  async function flip(c: CouponRow) {
    if (!c.id) return;
    const res = await toggleCoupon(c.id, !c.active);
    if (!res.ok) alert(res.error); else router.refresh();
  }

  return (
    <>
      <div className="mb-4 flex justify-end"><button className="btn btn-primary btn-sm" onClick={() => { setErr(''); setFind(''); setCur({ ...blank, code: randomCode() }); }}><Plus size={16} /> New coupon</button></div>
      <section className="card overflow-hidden">
        {rows.length === 0 ? <Empty title="No coupons yet">Create your first discount code.</Empty> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Code</th><th>Offer</th><th>Applies to</th><th>Validity</th><th>Used</th><th>Discount given</th><th>Status</th><th>On</th><th /></tr></thead>
              <tbody>
                {rows.map((c) => {
                  const st = status(c);
                  return (
                    <tr key={c.id}>
                      <td><p className="font-bold tracking-wide tnum">{c.code}</p>{c.title && <p className="max-w-[180px] truncate text-xs text-ink-500">{c.title}</p>}</td>
                      <td className="whitespace-nowrap">{offer(c)}{c.minSubtotal > 0 && <p className="text-xs text-ink-500">Min {tk(c.minSubtotal)}</p>}</td>
                      <td className="text-sm">
                        {c.scope === 'ALL' ? 'Whole store' : <><span className="font-medium">{SCOPES.find((s) => s.v === c.scope)?.l}</span><p className="max-w-[200px] truncate text-xs text-ink-500">{c.targetIds.map((i) => names[i] || '—').join(', ')}</p></>}
                        {c.firstOrderOnly && <Badge tone="violet" className="mt-1">First order</Badge>}
                      </td>
                      <td className="whitespace-nowrap text-xs text-ink-600">{c.startsAt || c.endsAt ? `${c.startsAt ? fmt(c.startsAt) : 'Now'} → ${c.endsAt ? fmt(c.endsAt) : 'No end'}` : 'Always'}</td>
                      <td className="tnum">{c.used ?? 0}{c.usageLimit > 0 && <span className="text-ink-400"> / {c.usageLimit}</span>}</td>
                      <td className="tnum">{tk(c.given ?? 0)}</td>
                      <td><Badge tone={st.tone}>{st.t}</Badge></td>
                      <td><Toggle checked={c.active} onChange={() => flip(c)} /></td>
                      <td className="whitespace-nowrap text-right">
                        <button className="btn btn-ghost btn-sm" aria-label="Copy code" onClick={() => navigator.clipboard?.writeText(c.code)}><Copy size={15} /></button>
                        <button className="btn btn-ghost btn-sm" aria-label="Edit" onClick={() => { setErr(''); setFind(''); setCur({ ...c, startsAt: toLocal(c.startsAt), endsAt: toLocal(c.endsAt) }); }}><Pencil size={15} /></button>
                        <button className="btn btn-ghost btn-sm text-red-600" aria-label="Delete" onClick={() => remove(c)}><Trash2 size={15} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={!!cur} onClose={() => setCur(null)} title={cur?.id ? 'Edit coupon' : 'New coupon'} width="max-w-3xl">
        {cur && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Coupon code *</label>
                <div className="flex gap-2">
                  <input className="input uppercase tnum" value={cur.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} maxLength={30} />
                  <button type="button" className="btn btn-outline shrink-0" onClick={() => set('code', randomCode())} title="Generate a random code"><Shuffle size={16} /></button>
                </div>
              </div>
              <div><label className="label">Title (shown to customers)</label><input className="input" value={cur.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Winter sale 10% off" maxLength={80} /></div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div><label className="label">Discount type</label>
                <select className="input" value={cur.type} onChange={(e) => set('type', e.target.value as CouponRow['type'])}>{TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
              </div>
              {cur.type !== 'FREE_SHIPPING' && <div><label className="label">{cur.type === 'PERCENT' ? 'Percent (%)' : 'Amount (৳)'}</label><input type="number" min={0} className="input tnum" value={cur.value} onChange={num('value')} /></div>}
              {cur.type === 'PERCENT' && <div><label className="label">Max discount (৳, 0 = no cap)</label><input type="number" min={0} className="input tnum" value={cur.maxDiscount} onChange={num('maxDiscount')} /></div>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Applies to</label>
                <select className="input" value={cur.scope} onChange={(e) => { set('scope', e.target.value as CouponRow['scope']); set('targetIds', []); setFind(''); }}>{SCOPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
              </div>
              <div><label className="label">Minimum {cur.scope === 'ALL' ? 'order' : 'eligible items'} amount (৳, 0 = none)</label><input type="number" min={0} className="input tnum" value={cur.minSubtotal} onChange={num('minSubtotal')} /></div>
            </div>

            {cur.scope !== 'ALL' && (
              <div className="rounded-2xl border border-ink-200 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <input className="input" placeholder="Search…" value={find} onChange={(e) => setFind(e.target.value)} />
                  <span className="shrink-0 text-xs text-ink-500 tnum">{cur.targetIds.length} selected</span>
                </div>
                <div className="max-h-52 space-y-0.5 overflow-y-auto">
                  {shown.map((o) => (
                    <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-ink-50">
                      <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={cur.targetIds.includes(o.id)} onChange={(e) => set('targetIds', e.target.checked ? [...cur.targetIds, o.id] : cur.targetIds.filter((x) => x !== o.id))} />
                      {o.name}
                    </label>
                  ))}
                  {!shown.length && <p className="px-2 py-3 text-sm text-ink-500">Nothing found.</p>}
                </div>
                <p className="mt-2 text-xs text-ink-500">The discount is calculated only on these items. {cur.type.includes('SHIPPING') ? 'The cart must contain at least one of them.' : ''}</p>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div><label className="label">Starts (Bangladesh time)</label><input type="datetime-local" className="input" value={cur.startsAt} onChange={(e) => set('startsAt', e.target.value)} /></div>
              <div><label className="label">Ends (Bangladesh time)</label><input type="datetime-local" className="input" value={cur.endsAt} onChange={(e) => set('endsAt', e.target.value)} /></div>
              <div><label className="label">Total usage limit (0 = unlimited)</label><input type="number" min={0} className="input tnum" value={cur.usageLimit} onChange={num('usageLimit')} /></div>
              <div><label className="label">Limit per customer / phone (0 = unlimited)</label><input type="number" min={0} className="input tnum" value={cur.perCustomerLimit} onChange={num('perCustomerLimit')} /></div>
            </div>

            <div className="flex flex-wrap gap-x-8 gap-y-3">
              <Toggle checked={cur.firstOrderOnly} onChange={(v) => set('firstOrderOnly', v)} label="First order only" />
              <Toggle checked={cur.showOnStore} onChange={(v) => set('showOnStore', v)} label="Show as an offer on product pages" />
              <Toggle checked={cur.active} onChange={(v) => set('active', v)} label="Active" />
            </div>

            {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
            <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
              <button className="btn btn-outline" onClick={() => setCur(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save} disabled={busy}>{busy && <Loader2 className="animate-spin" size={16} />} Save coupon</button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
