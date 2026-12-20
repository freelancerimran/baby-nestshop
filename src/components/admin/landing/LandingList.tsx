'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, ExternalLink, Eye, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { cn, dt } from '@/lib/utils';
import { createLandingPage, deleteLandingPage, duplicateLandingPage, setLandingPublished } from '@/actions/landing';
import type { ActionResult } from '@/lib/landing/types';
import { Field, inputCls } from './fields';

export type LandingRow = {
  id: string; title: string; slug: string; published: boolean; previewToken: string;
  product: string | null; orders: number; tiers: number; updatedAt: string;
};

export function LandingList({ rows, products, q, prefillProductId }: { rows: LandingRow[]; products: { id: string; name: string }[]; q: string; prefillProductId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  const [title, setTitle] = useState(prefillProductId ? `${products.find((p) => p.id === prefillProductId)?.name ?? ''} offer` : '');
  const [productId, setProductId] = useState(prefillProductId);
  const [busy, setBusy] = useState<string | null>(null);

  async function act<T>(key: string, p: Promise<ActionResult<T>>) {
    setBusy(key);
    setErr('');
    const r = await p;
    setBusy(null);
    if (!r.ok) { setErr(r.error); return null; }
    start(() => router.refresh());
    return r.data;
  }

  return (
    <div className="space-y-5">
      <form className="card grid gap-3 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={async (e) => {
        e.preventDefault();
        const r = await act('create', createLandingPage({ title, productId: productId || undefined }));
        if (r) router.push(`/admin/landing-pages/${r.id}`);
      }}>
        <Field label="Create from product (prefills images, title & 1x/2x/3x combos)">
          <select className={inputCls} value={productId} onChange={(e) => { setProductId(e.target.value); if (!title && e.target.value) setTitle(`${products.find((p) => p.id === e.target.value)?.name ?? ''} offer`); }}>
            <option value="">— no product (link later) —</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Page title"><input className={inputCls} required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Winter carrier offer" /></Field>
        <button className="btn btn-dark" disabled={busy === 'create'}>{busy === 'create' ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Create page</button>
      </form>

      <form className="flex gap-2" action="/admin/landing-pages">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input name="q" defaultValue={q} className={cn(inputCls, 'pl-9')} placeholder="Search title, slug or product" />
        </div>
        <button className="btn btn-outline">Search</button>
      </form>

      {err && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-ink-100 text-left text-xs uppercase tracking-wide text-ink-500">
            <tr><th className="px-4 py-3">Page</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Combos</th><th className="px-4 py-3 text-right">Orders</th><th className="px-4 py-3">Updated</th><th className="px-4 py-3" /></tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-ink-50/60">
                <td className="px-4 py-3"><Link href={`/admin/landing-pages/${r.id}`} className="font-semibold hover:text-brand-700">{r.title}</Link><p className="text-xs text-ink-500">/lp/{r.slug}</p></td>
                <td className="px-4 py-3 text-ink-600">{r.product ?? <span className="text-ink-400">—</span>}</td>
                <td className="px-4 py-3">
                  <button type="button" disabled={busy === `pub${r.id}`} onClick={() => void act(`pub${r.id}`, setLandingPublished(r.id, !r.published))}
                    className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', r.published ? 'bg-sage-100 text-sage-800' : 'bg-ink-100 text-ink-600')} title="Click to toggle">
                    {r.published ? 'Live' : 'Draft'}
                  </button>
                </td>
                <td className="px-4 py-3 text-right tnum">{r.tiers}</td>
                <td className="px-4 py-3 text-right tnum">{r.orders}</td>
                <td className="px-4 py-3 text-xs text-ink-500">{dt(r.updatedAt)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Link href={`/admin/landing-pages/${r.id}`} className="btn btn-ghost btn-sm" aria-label="Edit"><Pencil size={14} /></Link>
                    <a href={`/lp/${r.slug}?preview=${r.previewToken}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" aria-label="Preview"><Eye size={14} /></a>
                    {r.published && <a href={`/lp/${r.slug}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" aria-label="View live"><ExternalLink size={14} /></a>}
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Duplicate" disabled={busy === `dup${r.id}`} onClick={async () => { const d = await act(`dup${r.id}`, duplicateLandingPage(r.id)); if (d) router.push(`/admin/landing-pages/${d.id}`); }}><Copy size={14} /></button>
                    <button type="button" className="btn btn-ghost btn-sm text-red-600" aria-label="Delete" onClick={() => { if (confirm(`Delete “${r.title}”? Orders stay, but lose the page link.`)) void act(`del${r.id}`, deleteLandingPage(r.id)); }}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={7} className="px-4 py-10 text-center text-ink-500">{q ? 'No landing pages match.' : 'No landing pages yet – create one above.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {pending && <p className="text-xs text-ink-400">Refreshing…</p>}
    </div>
  );
}
