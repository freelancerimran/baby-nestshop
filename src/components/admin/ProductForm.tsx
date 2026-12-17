'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Toggle } from '@/components/ui/bits';
import { deleteProduct, saveProduct } from '@/actions/catalog';
import { money } from '@/lib/utils';

export type VariantForm = { id?: string; name: string; sku: string; price: number; comparePrice: number | null; costPrice: number; stock: number; lowStockAt: number; images: string[]; isNew?: boolean };
export type ProductFormData = {
  id?: string; name: string; slug: string; description: string; categoryId: string; brandId: string; status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'; featured: boolean; images: string[]; variants: VariantForm[];
};

const blankVariant = (): VariantForm => ({ name: 'Default', sku: '', price: 0, comparePrice: null, costPrice: 0, stock: 0, lowStockAt: 5, images: [], isNew: true });
const n = (v: string) => Math.max(0, Math.round(Number(v) || 0));

export function ProductForm({ initial, categories, brands, canManage }: {
  initial: ProductFormData; categories: { id: string; name: string }[]; brands: { id: string; name: string }[]; canManage: boolean;
}) {
  const router = useRouter();
  const [p, setP] = useState<ProductFormData>(initial.variants.length ? initial : { ...initial, variants: [blankVariant()] });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const multi = p.variants.length > 1 || p.variants[0]?.name !== 'Default';
  const setV = (i: number, patch: Partial<VariantForm>) => setP({ ...p, variants: p.variants.map((v, k) => (k === i ? { ...v, ...patch } : v)) });

  async function save() {
    setErr(''); setBusy(true);
    const res = await saveProduct({
      id: p.id, name: p.name, slug: p.slug, description: p.description, categoryId: p.categoryId || null, brandId: p.brandId || null,
      status: p.status, featured: p.featured, images: p.images,
      variants: p.variants.map((v) => ({ id: v.id, name: v.name || 'Default', sku: v.sku, price: v.price, comparePrice: v.comparePrice, costPrice: v.costPrice, stock: v.stock, lowStockAt: v.lowStockAt, images: v.images })),
    });
    setBusy(false);
    if (!res.ok) { setErr(res.error); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    router.push('/admin/products'); router.refresh();
  }
  async function remove() {
    if (!p.id || !confirm('Delete this product? Products with order history are archived instead.')) return;
    setBusy(true);
    const res = await deleteProduct(p.id);
    setBusy(false);
    if (!res.ok) { setErr(res.error); return; }
    router.push('/admin/products'); router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Basic information</h2>
          <div><label className="label">Product name *</label><input className="input" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} /></div>
          <div><label className="label">Description</label><textarea rows={6} className="input" value={p.description} onChange={(e) => setP({ ...p, description: e.target.value })} placeholder="Supports simple formatting: **bold**, - bullet lists, ## headings" /></div>
          <div><label className="label">URL slug</label><input className="input" value={p.slug} onChange={(e) => setP({ ...p, slug: e.target.value })} placeholder="auto-generated from the name" /></div>
        </section>

        <section className="card space-y-3 p-5">
          <h2 className="font-semibold">Product images</h2>
          <ImageUploader value={p.images} onChange={(v) => setP({ ...p, images: v })} folder="products" max={10} hint="Upload from your computer. The first image is the main one; use the arrows on hover to reorder." />
        </section>

        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <div><h2 className="font-semibold">Pricing, SKU & stock</h2><p className="text-xs text-ink-500">Prices are in BDT (৳). Add variants for sizes, colours or packs.</p></div>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setP({ ...p, variants: [...p.variants, { ...blankVariant(), name: '' }] })}><Plus size={15} /> Add variant</button>
          </div>
          <div className="space-y-4">
            {p.variants.map((v, i) => (
              <div key={v.id ?? `new-${i}`} className="rounded-2xl border border-ink-200 p-4">
                <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
                  {multi && <div className="col-span-2 md:col-span-2"><label className="label">Variant name</label><input className="input" value={v.name} onChange={(e) => setV(i, { name: e.target.value })} placeholder="e.g. Pink / Medium" /></div>}
                  <div className={multi ? 'md:col-span-2' : 'md:col-span-2'}><label className="label">SKU</label><input className="input tnum" value={v.sku} onChange={(e) => setV(i, { sku: e.target.value })} /></div>
                  <div><label className="label">Price *</label><input type="number" min={0} className="input tnum" value={v.price} onChange={(e) => setV(i, { price: n(e.target.value) })} /></div>
                  <div><label className="label">Compare-at</label><input type="number" min={0} className="input tnum" value={v.comparePrice ?? ''} placeholder="optional" onChange={(e) => setV(i, { comparePrice: e.target.value ? n(e.target.value) : null })} /></div>
                  <div><label className="label">Cost</label><input type="number" min={0} className="input tnum" value={v.costPrice} onChange={(e) => setV(i, { costPrice: n(e.target.value) })} /></div>
                  <div>
                    <label className="label">{v.isNew || !v.id ? 'Opening stock' : 'In stock'}</label>
                    {v.id && !v.isNew ? <p className="flex h-[42px] items-center rounded-xl bg-ink-50 px-3.5 text-sm font-semibold tnum">{v.stock} <Link href="/admin/stock" className="ml-2 text-xs font-medium text-brand-700 underline">adjust</Link></p> : <input type="number" min={0} className="input tnum" value={v.stock} onChange={(e) => setV(i, { stock: n(e.target.value) })} />}
                  </div>
                  <div><label className="label">Low-stock at</label><input type="number" min={0} className="input tnum" value={v.lowStockAt} onChange={(e) => setV(i, { lowStockAt: n(e.target.value) })} /></div>
                </div>
                {v.price > 0 && <p className="mt-2 text-xs text-ink-500 tnum">Margin: {v.costPrice > 0 ? `${money(v.price - v.costPrice)} (${(((v.price - v.costPrice) / v.price) * 100).toFixed(0)}%)` : 'add cost to see margin'}</p>}
                {multi && (
                  <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
                    <ImageUploader label="Variant images (optional)" value={v.images} onChange={(imgs) => setV(i, { images: imgs })} folder="variants" max={4} hint="Shown when this variant is selected." />
                    {p.variants.length > 1 && <button type="button" onClick={() => setP({ ...p, variants: p.variants.filter((_, k) => k !== i) })} className="btn btn-ghost btn-sm text-red-600"><Trash2 size={15} /> Remove variant</button>}
                  </div>
                )}
              </div>
            ))}
          </div>
          {!multi && <p className="mt-3 text-xs text-ink-500">This product has a single price. Click “Add variant” to offer sizes, colours or packs.</p>}
        </section>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-20 lg:h-fit">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Organisation</h2>
          <div><label className="label">Status</label><select className="input" value={p.status} onChange={(e) => setP({ ...p, status: e.target.value as ProductFormData['status'] })}><option value="ACTIVE">Active (visible)</option><option value="DRAFT">Draft (hidden)</option><option value="ARCHIVED">Archived</option></select></div>
          <div><label className="label">Category</label><select className="input" value={p.categoryId} onChange={(e) => setP({ ...p, categoryId: e.target.value })}><option value="">— None —</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="label">Sub-brand</label><select className="input" value={p.brandId} onChange={(e) => setP({ ...p, brandId: e.target.value })}><option value="">— BabyNest (no sub-brand) —</option>{brands.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <Toggle checked={p.featured} onChange={(v) => setP({ ...p, featured: v })} label="Featured (“Just for you”)" />
        </section>
        <div className="flex flex-col gap-2">
          <button onClick={save} disabled={busy || !canManage} className="btn btn-primary py-3">{busy && <Loader2 size={16} className="animate-spin" />} {p.id ? 'Save changes' : 'Create product'}</button>
          <Link href="/admin/products" className="btn btn-outline">Cancel</Link>
          {p.id && canManage && <button onClick={remove} disabled={busy} className="btn btn-ghost text-red-600">Delete product</button>}
        </div>
      </aside>
    </div>
  );
}
