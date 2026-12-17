'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Toggle, Badge, Empty } from '@/components/ui/bits';
import { deleteBanner, deleteHeroSlide, reorderBanners, reorderHeroSlides, saveBanner, saveHeroSlide } from '@/actions/content';

export type Slide = { id?: string; title: string; subtitle: string; ctaLabel: string; link: string; imageUrl: string; bgColor: string; active: boolean };
const blank: Slide = { title: '', subtitle: '', ctaLabel: 'Shop now', link: '/shop', imageUrl: '', bgColor: '#EEF3F2', active: true };
const SWATCHES = ['#F5F6F8', '#EEF3F2', '#DDEEEC', '#E8F1E6', '#FFF1CF', '#E6EEFB', '#F3E8FB', '#FFE9DC'];

/** Create / edit / reorder / activate hero slides (kind="hero") or the 3 promo banners (kind="banner"). */
export function SlideManager({ kind, items }: { kind: 'hero' | 'banner'; items: Slide[] }) {
  const router = useRouter();
  const [cur, setCur] = useState<Slide | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const hero = kind === 'hero';

  const payload = (s: Slide) => hero
    ? { id: s.id, title: s.title, subtitle: s.subtitle, ctaLabel: s.ctaLabel, ctaHref: s.link, imageUrl: s.imageUrl, bgColor: s.bgColor, active: s.active }
    : { id: s.id, title: s.title, subtitle: s.subtitle, ctaLabel: s.ctaLabel, href: s.link, imageUrl: s.imageUrl, bgColor: s.bgColor, active: s.active };

  async function save(s = cur) {
    if (!s) return;
    setBusy(true); setErr('');
    const res = await (hero ? saveHeroSlide : saveBanner)(payload(s));
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setCur(null); router.refresh();
  }
  async function move(i: number, d: number) {
    const ids = items.map((x) => x.id!); const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    await (hero ? reorderHeroSlides : reorderBanners)(ids); router.refresh();
  }
  async function remove(s: Slide) {
    if (!confirm(`Delete “${s.title}”?`)) return;
    const res = await (hero ? deleteHeroSlide : deleteBanner)(s.id!);
    if (!res.ok) alert(res.error); else router.refresh();
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-500">{hero ? 'Slides appear in this order on the homepage and rotate every 6 seconds.' : 'The first three active banners appear as promo cards under the product tabs.'}</p>
        <button className="btn btn-primary btn-sm shrink-0" onClick={() => { setErr(''); setCur(blank); }}><Plus size={16} /> Add {hero ? 'slide' : 'banner'}</button>
      </div>
      {items.length === 0 ? <div className="card"><Empty title={`No ${hero ? 'slides' : 'banners'} yet`} /></div> : (
        <ul className="space-y-3">
          {items.map((s, i) => (
            <li key={s.id} className="card flex flex-wrap items-center gap-4 p-3 sm:p-4">
              <div className="relative h-20 w-36 shrink-0 overflow-hidden rounded-xl" style={{ background: s.bgColor }}>
                {s.imageUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{s.title}</p><p className="truncate text-sm text-ink-500">{s.subtitle || '—'}</p>{s.ctaLabel && <p className="text-xs text-brand-700">{s.ctaLabel} → <span className="text-ink-500">{s.link}</span></p>}</div>
              <Badge tone={s.active ? 'green' : 'gray'}>{s.active ? 'Active' : 'Hidden'}</Badge>
              <div className="flex items-center">
                <button className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={16} /></button>
                <button className="btn btn-ghost btn-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={16} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => { setErr(''); setCur(s); }} aria-label="Edit"><Pencil size={16} /></button>
                <button className="btn btn-ghost btn-sm text-red-600" onClick={() => remove(s)} aria-label="Delete"><Trash2 size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!cur} onClose={() => setCur(null)} title={cur?.id ? 'Edit' : 'Add'} width="max-w-xl"
        footer={<><button className="btn btn-outline" onClick={() => setCur(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={() => save()}>{busy && <Loader2 size={16} className="animate-spin" />} Save</button></>}>
        {cur && (
          <div className="space-y-4">
            {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
            <ImageUploader label="Image" square={false} value={cur.imageUrl ? [cur.imageUrl] : []} onChange={(v) => setCur({ ...cur, imageUrl: v[0] ?? '' })} folder={hero ? 'hero' : 'banners'} hint={hero ? 'Landscape image, about 1200×800 px. Shown on the right of the text.' : 'Optional image shown on the right side of the card.'} />
            <div><label className="label">Title *</label><input className="input" value={cur.title} onChange={(e) => setCur({ ...cur, title: e.target.value })} /></div>
            <div><label className="label">Subtitle</label><input className="input" value={cur.subtitle} onChange={(e) => setCur({ ...cur, subtitle: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Button label</label><input className="input" value={cur.ctaLabel} onChange={(e) => setCur({ ...cur, ctaLabel: e.target.value })} /></div>
              <div><label className="label">Button link</label><input className="input" value={cur.link} placeholder="/shop or /brand/nestlya-digital" onChange={(e) => setCur({ ...cur, link: e.target.value })} /></div>
            </div>
            <div>
              <span className="label">Background colour</span>
              <div className="flex flex-wrap items-center gap-2">
                {SWATCHES.map((c) => <button key={c} type="button" onClick={() => setCur({ ...cur, bgColor: c })} aria-label={c} className={`h-8 w-8 rounded-full border-2 ${cur.bgColor.toLowerCase() === c.toLowerCase() ? 'border-brand-600' : 'border-white shadow'}`} style={{ background: c }} />)}
                <input type="color" value={cur.bgColor} onChange={(e) => setCur({ ...cur, bgColor: e.target.value })} className="h-8 w-10 cursor-pointer rounded border border-ink-200" aria-label="Custom colour" />
              </div>
            </div>
            <Toggle checked={cur.active} onChange={(v) => setCur({ ...cur, active: v })} label="Active (visible on the storefront)" />
          </div>
        )}
      </Modal>
    </>
  );
}
