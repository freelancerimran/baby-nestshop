'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Toggle, Badge, Empty } from '@/components/ui/bits';
import { deleteBrand, deleteCategory, saveBrand, saveCategory } from '@/actions/catalog';

type Item = { id?: string; name: string; slug: string; description: string; logoUrl: string; bannerUrl: string; active: boolean; sortOrder: number; count?: number };
const blank: Item = { name: '', slug: '', description: '', logoUrl: '', bannerUrl: '', active: true, sortOrder: 0 };

export function TaxonomyManager({ kind, items, canManage }: { kind: 'brand' | 'category'; items: Item[]; canManage: boolean }) {
  const router = useRouter();
  const [cur, setCur] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const isBrand = kind === 'brand';
  const noun = isBrand ? 'sub-brand' : 'category';

  async function save() {
    if (!cur) return;
    setBusy(true); setErr('');
    const res = await (isBrand ? saveBrand : saveCategory)(cur);
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setCur(null); router.refresh();
  }
  async function remove(it: Item) {
    if (!it.id || !confirm(`Delete “${it.name}”? Products will stay in the catalog without a ${noun}.`)) return;
    const res = await (isBrand ? deleteBrand : deleteCategory)(it.id);
    if (!res.ok) alert(res.error); else router.refresh();
  }

  return (
    <>
      <div className="mb-4 flex justify-end">{canManage && <button className="btn btn-primary btn-sm" onClick={() => { setErr(''); setCur({ ...blank, sortOrder: items.length }); }}><Plus size={16} /> Add {noun}</button>}</div>
      <section className="card overflow-hidden">
        {items.length === 0 ? <Empty title={`No ${noun}s yet`} /> : (
          <table className="tbl">
            <thead><tr><th>{isBrand ? 'Logo' : 'Image'}</th><th>Name</th><th>Slug</th><th>Products</th><th>Order</th><th>Status</th><th /></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id}>
                  <td><span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-brand-50 font-bold text-brand-700">{it.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={it.logoUrl} alt="" className="h-full w-full object-contain p-1" /> : it.name[0]}</span></td>
                  <td><p className="font-semibold">{it.name}</p>{it.description && <p className="max-w-xs truncate text-xs text-ink-500">{it.description}</p>}</td>
                  <td className="text-ink-500">{it.slug}</td><td className="tnum">{it.count ?? 0}</td><td className="tnum">{it.sortOrder}</td>
                  <td><Badge tone={it.active ? 'green' : 'gray'}>{it.active ? 'Active' : 'Hidden'}</Badge></td>
                  <td className="text-right">{canManage && <><button className="btn btn-ghost btn-sm" onClick={() => { setErr(''); setCur(it); }} aria-label="Edit"><Pencil size={15} /></button><button className="btn btn-ghost btn-sm text-red-600" onClick={() => remove(it)} aria-label="Delete"><Trash2 size={15} /></button></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <Modal open={!!cur} onClose={() => setCur(null)} title={cur?.id ? `Edit ${noun}` : `Add ${noun}`}
        footer={<><button className="btn btn-outline" onClick={() => setCur(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Save</button></>}>
        {cur && (
          <div className="space-y-4">
            {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
            <ImageUploader label={isBrand ? 'Brand logo' : 'Category image'} value={cur.logoUrl ? [cur.logoUrl] : []} onChange={(v) => setCur({ ...cur, logoUrl: v[0] ?? '' })} folder={isBrand ? 'brands' : 'categories'} hint="Upload from your computer. A square logo on a transparent or white background works best." />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Name *</label><input className="input" value={cur.name} onChange={(e) => setCur({ ...cur, name: e.target.value })} /></div>
              <div><label className="label">Slug</label><input className="input" value={cur.slug} placeholder="auto" onChange={(e) => setCur({ ...cur, slug: e.target.value })} /></div>
            </div>
            {isBrand && <div><label className="label">Description</label><textarea rows={3} className="input" value={cur.description} onChange={(e) => setCur({ ...cur, description: e.target.value })} /></div>}
            {isBrand && <ImageUploader label="Banner (optional)" square={false} value={cur.bannerUrl ? [cur.bannerUrl] : []} onChange={(v) => setCur({ ...cur, bannerUrl: v[0] ?? '' })} folder="brands" hint="Shown faintly behind the brand page header." />}
            <div className="flex items-end gap-6">
              <div className="w-28"><label className="label">Sort order</label><input type="number" className="input tnum" value={cur.sortOrder} onChange={(e) => setCur({ ...cur, sortOrder: Math.round(Number(e.target.value) || 0) })} /></div>
              <Toggle checked={cur.active} onChange={(v) => setCur({ ...cur, active: v })} label="Visible on storefront" />
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
