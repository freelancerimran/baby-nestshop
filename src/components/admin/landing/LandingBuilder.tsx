'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, ChevronDown, Copy, Eye, ExternalLink, Loader2, Plus, RefreshCw, Save, Star, Trash2 } from 'lucide-react';
import { cn, money } from '@/lib/utils';
import {
  addLandingSection, deleteBundleTier, deleteLandingReview, deleteLandingSection, duplicateLandingPage, moveBundleTier, moveLandingReview,
  moveLandingSection, regeneratePreviewToken, saveBundleTier, saveLandingReview, saveLandingSection, setLandingPublished, toggleLandingSection,
  updateLandingPage, type LandingMetaInput, type ReviewInput, type TierInput,
} from '@/actions/landing';
import { SECTION_LABELS, SECTION_TYPES, type SectionType } from '@/lib/landing/sections';
import { tierSavings } from '@/lib/landing/pricing';
import { buildTierItems, itemsListTotal, pickVariant, wantedItems, type ComboItem, type ComboProduct } from '@/lib/landing/combo';
import { REVIEW_SOURCES, REVIEW_SOURCE_LABEL, type ActionResult, type AdminLandingData, type AdminTier, type AnySection, type ReviewDTO, type TierDTO } from '@/lib/landing/types';
import { TierCard } from '@/components/landing/TierCard';
import { LP_CSS } from '@/components/landing/lp-css';
import { Area, Color, ImageInput, ImageList, Num, Select, Text, Toggle } from './fields';
import { SectionEditor } from './SectionEditor';

type Tab = 'page' | 'sections' | 'offers' | 'reviews';

/** Runs a server action, refreshes server props on success and exposes a status line. */
function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function act<T>(p: Promise<ActionResult<T>>, okText = 'Saved'): Promise<T | null> {
    const r = await p;
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return null; }
    setMsg({ ok: true, text: okText });
    start(() => router.refresh());
    return r.data;
  }
  return { act, pending, msg, setMsg };
}

function Status({ msg }: { msg: { ok: boolean; text: string } | null }) {
  if (!msg) return null;
  return <span className={cn('text-xs font-medium', msg.ok ? 'text-sage-700' : 'text-red-600')} role="status">{msg.text}</span>;
}

const hash = (v: unknown) => { const s = JSON.stringify(v); let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return String(h); };

// ───────── Page & SEO ─────────

function PagePanel({ d }: { d: AdminLandingData }) {
  const { act, msg } = useAct();
  const [f, setF] = useState<LandingMetaInput>({
    title: d.title, slug: d.slug, productId: d.productId, variantId: d.variantId, accentColor: d.accentColor, ctaLabel: d.ctaLabel,
    showStockBadge: d.showStockBadge, seoTitle: d.seoTitle, seoDescription: d.seoDescription, ogImageUrl: d.ogImageUrl,
  });
  const product = d.products.find((p) => p.id === f.productId) ?? null;
  const media = product ? [...new Set([...product.variants.flatMap((v) => v.images), ...product.images])] : [];
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); await act(updateLandingPage(d.id, f)); setBusy(false); };
  return (
    <div className="card space-y-4 p-5">
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="Internal title" value={f.title} max={120} onChange={(title) => setF({ ...f, title })} />
        <Text label="URL slug" value={f.slug} max={80} onChange={(slug) => setF({ ...f, slug })} hint={`Public URL: /lp/${f.slug}`} />
        <Select label="Product" value={f.productId ?? ''} onChange={(v) => setF({ ...f, productId: v || null, variantId: null })}
          options={[{ value: '', label: '— none —' }, ...d.products.map((p) => ({ value: p.id, label: p.name }))]} />
        <Select label="Variant used for orders & stock" value={f.variantId ?? ''} onChange={(v) => setF({ ...f, variantId: v || null })}
          options={[{ value: '', label: product ? 'First active variant' : '— pick a product —' }, ...(product?.variants ?? []).map((v) => ({ value: v.id, label: `${v.name} · ${money(v.price)} · stock ${v.stock}` }))]} />
        <Color label="Brand accent (bands, buttons)" value={f.accentColor} onChange={(accentColor) => setF({ ...f, accentColor })} />
        <Text label="CTA button label" value={f.ctaLabel} max={40} onChange={(ctaLabel) => setF({ ...f, ctaLabel })} />
      </div>
      <Toggle label="Show stock indicator" checked={f.showStockBadge} onChange={(showStockBadge) => setF({ ...f, showStockBadge })} hint="“Only N left” when stock ≤ low-stock level, otherwise “Ready to ship”." />
      <div className="grid gap-3 border-t border-ink-100 pt-4 sm:grid-cols-2">
        <Text label="SEO / OG title" value={f.seoTitle} max={120} onChange={(seoTitle) => setF({ ...f, seoTitle })} />
        <ImageInput label="Share image (OG)" value={f.ogImageUrl} media={media} onChange={(ogImageUrl) => setF({ ...f, ogImageUrl })} />
        <div className="sm:col-span-2"><Area label="SEO / OG description" value={f.seoDescription} max={300} onChange={(seoDescription) => setF({ ...f, seoDescription })} /></div>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => void save()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save page</button>
        <Status msg={msg} />
      </div>
    </div>
  );
}

// ───────── Sections ─────────

function SectionCard({ s, first, last, media, act }: { s: AnySection; first: boolean; last: boolean; media: string[]; act: ReturnType<typeof useAct>['act'] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AnySection>(s);
  const [busy, setBusy] = useState(false);
  const saved = hash(s.config);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setDraft(s), [saved]); // server copy changed (after save) → reset draft, keep the card open
  const dirty = hash(draft.config) !== hash(s.config);
  return (
    <div className={cn('card overflow-hidden', !s.enabled && 'opacity-60')}>
      <div className="flex items-center gap-2 px-4 py-3">
        <button type="button" onClick={() => setOpen(!open)} className="flex flex-1 items-center gap-2 text-left text-sm font-semibold">
          <ChevronDown size={16} className={cn('transition', open && 'rotate-180')} />
          {SECTION_LABELS[s.type]}{dirty && <span className="rounded-full bg-amber-100 px-2 text-[10px] text-amber-800">unsaved</span>}
        </button>
        <Toggle label="" checked={s.enabled} onChange={(v) => void act(toggleLandingSection(s.id, v), v ? 'Section shown' : 'Section hidden')} />
        <button type="button" className="btn btn-ghost btn-sm" disabled={first} onClick={() => void act(moveLandingSection(s.id, -1), 'Moved')} aria-label="Move up"><ArrowUp size={14} /></button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={last} onClick={() => void act(moveLandingSection(s.id, 1), 'Moved')} aria-label="Move down"><ArrowDown size={14} /></button>
        <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={() => { if (confirm(`Delete “${SECTION_LABELS[s.type]}”?`)) void act(deleteLandingSection(s.id), 'Section deleted'); }} aria-label="Delete"><Trash2 size={14} /></button>
      </div>
      {open && (
        <div className="space-y-4 border-t border-ink-100 bg-ink-50/40 p-4">
          <SectionEditor section={draft} onChange={setDraft} media={media} />
          <div className="flex gap-2">
            <button type="button" className="btn btn-dark btn-sm" disabled={busy || !dirty} onClick={async () => { setBusy(true); await act(saveLandingSection(s.id, draft.config)); setBusy(false); }}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save section
            </button>
            {dirty && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft(s)}>Discard</button>}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionsPanel({ d, media }: { d: AdminLandingData; media: string[] }) {
  const { act, msg } = useAct();
  const [type, setType] = useState<SectionType>('FEATURES');
  return (
    <div className="space-y-3">
      {d.sections.map((s, i) => (
        <SectionCard key={s.id} s={s} first={i === 0} last={i === d.sections.length - 1} media={media} act={act} />
      ))}
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <Select label="Add section" value={type} onChange={setType} options={SECTION_TYPES.map((t) => ({ value: t, label: SECTION_LABELS[t] }))} className="min-w-[240px]" />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => void act(addLandingSection(d.id, type), 'Section added')}><Plus size={14} /> Add</button>
        <Status msg={msg} />
      </div>
    </div>
  );
}

// ───────── Offers (combo tiers) with live preview ─────────

type TierDraft = TierInput & { comboItems: ComboItem[] };
const blankTier = (unit: number): TierDraft => ({ label: '', badgeText: '', qty: 1, price: unit, compareAtPrice: null, perUnitLabel: '', freeShipping: false, thumbnailUrl: '', giftText: '', isDefault: false, active: true, comboItems: [] });
const toInput = (t: AdminTier): TierDraft => ({ label: t.label, badgeText: t.badgeText, qty: t.isCombo ? 1 : t.qty, price: t.price, compareAtPrice: t.compareAtPrice, perUnitLabel: t.perUnitLabel, freeShipping: t.freeShipping, thumbnailUrl: t.thumbnailUrl, giftText: t.giftText, isDefault: t.isDefault, active: t.active, comboItems: t.comboItems });

/** Multi-product combo rows: product · option · qty. */
function ComboRows({ items, products, onChange }: { items: ComboItem[]; products: AdminLandingData['products']; onChange: (v: ComboItem[]) => void }) {
  const set = (i: number, next: ComboItem) => onChange(items.map((x, k) => (k === i ? next : x)));
  return (
    <div className="space-y-2">
      {items.map((it, i) => {
        const p = products.find((x) => x.id === it.productId);
        return (
          <div key={i} className="grid grid-cols-[1fr_1fr_80px_auto] items-end gap-2 rounded-xl border border-ink-200 bg-ink-50/50 p-2">
            <Select label={`Product ${i + 1}`} value={it.productId} onChange={(productId) => set(i, { ...it, productId, variantId: null })}
              options={[...(p ? [] : [{ value: it.productId, label: '— removed product —' }]), ...products.map((x) => ({ value: x.id, label: x.name }))]} />
            <Select label="Option" value={it.variantId ?? ''} onChange={(v) => set(i, { ...it, variantId: v || null })}
              options={[{ value: '', label: 'First available' }, ...(p?.variants ?? []).map((v) => ({ value: v.id, label: `${v.name} · ${money(v.price)} · stock ${v.stock}` }))]} />
            <Num label="Qty" value={it.qty} min={1} max={50} onChange={(v) => set(i, { ...it, qty: Math.min(50, Math.max(1, Math.round(v ?? 1))) })} />
            <button type="button" className="btn btn-ghost btn-sm mb-0.5 text-red-600" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove product"><Trash2 size={14} /></button>
          </div>
        );
      })}
      {items.length < 10 && (
        <button type="button" className="btn btn-outline btn-sm" disabled={!products.length}
          onClick={() => onChange([...items, { productId: products.find((x) => !items.some((it) => it.productId === x.id))?.id ?? products[0].id, variantId: null, qty: 1 }])}>
          <Plus size={14} /> Add product
        </button>
      )}
    </div>
  );
}

function OffersPanel({ d, media }: { d: AdminLandingData; media: string[] }) {
  const { act, msg } = useAct();
  const productMap = useMemo(() => new Map<string, ComboProduct>(d.products.map((p) => [p.id, p])), [d.products]);
  const pageProduct = d.products.find((p) => p.id === d.productId) ?? null;
  const pageVariant = pageProduct ? pickVariant(pageProduct, d.variantId) : undefined;
  const unit = pageVariant?.price ?? 0;
  const [sel, setSel] = useState<string>(d.tiers.find((t) => t.isDefault)?.id ?? d.tiers[0]?.id ?? 'new');
  const selTier = d.tiers.find((t) => t.id === sel) ?? null;
  const [draft, setDraft] = useState<TierDraft>(selTier ? toInput(selTier) : blankTier(unit));
  const [mode, setMode] = useState<'single' | 'combo'>(selTier?.isCombo ? 'combo' : 'single');
  const [busy, setBusy] = useState(false);
  const selHash = selTier ? hash(selTier) : '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (selTier) { setDraft(toInput(selTier)); setMode(selTier.isCombo ? 'combo' : 'single'); } }, [selHash]);

  const choose = (id: string) => {
    setSel(id);
    const t = d.tiers.find((x) => x.id === id);
    setDraft(t ? toInput(t) : blankTier(unit));
    setMode(t?.isCombo ? 'combo' : 'single');
  };
  const switchMode = (m: 'single' | 'combo') => {
    setMode(m);
    if (m === 'single') setDraft({ ...draft, comboItems: [] });
    else if (!draft.comboItems.length) {
      const first = d.productId ?? d.products[0]?.id;
      setDraft({ ...draft, comboItems: first ? [{ productId: first, variantId: d.productId ? d.variantId : null, qty: 1 }] : [] });
    }
  };

  // live preview: the selected card shows the unsaved draft, resolved exactly like the server does
  const draftItems = buildTierItems(wantedItems({ qty: Number(draft.qty) || 1, comboItems: mode === 'combo' ? draft.comboItems : [] }, d), productMap);
  const draftDTO: TierDTO = {
    id: sel, label: draft.label || 'New offer', badgeText: draft.badgeText ?? '', qty: Number(draft.qty) || 1, price: Number(draft.price) || 0,
    compareAtPrice: draft.compareAtPrice === null || draft.compareAtPrice === undefined ? null : Number(draft.compareAtPrice),
    perUnitLabel: draft.perUnitLabel ?? '', freeShipping: !!draft.freeShipping, thumbnailUrl: draft.thumbnailUrl ?? '', giftText: draft.giftText ?? '', isDefault: !!draft.isDefault,
    isCombo: mode === 'combo' && draft.comboItems.length > 0, items: draftItems,
  };
  const previewTiers: TierDTO[] = [...d.tiers.filter((t) => t.active || t.id === sel).map((t) => (t.id === sel ? draftDTO : t)), ...(sel === 'new' ? [draftDTO] : [])];
  const mainImage = draftDTO.thumbnailUrl || (draftDTO.isCombo ? draftItems[0]?.image : '') || pageVariant?.images[0] || pageProduct?.images[0] || '/placeholder.svg';
  const listTotal = itemsListTotal(draftItems);
  const s = tierSavings(draftDTO, listTotal);
  const unresolved = draftItems.some((i) => !i.available);

  const save = async () => {
    setBusy(true);
    const payload: TierInput = { ...draft, comboItems: mode === 'combo' ? draft.comboItems : [] };
    const r = await act(saveBundleTier(d.id, payload, sel === 'new' ? undefined : sel), 'Offer saved');
    if (r && sel === 'new') setSel(r.id);
    setBusy(false);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
      {/* Live preview – same component as /lp */}
      <div className="lp-root card space-y-3 p-4" style={{ ['--lp-accent' as string]: d.accentColor }}>
        <style dangerouslySetInnerHTML={{ __html: LP_CSS }} />
        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Live preview · click an offer</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={mainImage} src={mainImage} alt="" className="aspect-square w-full animate-fadeIn rounded-xl bg-ink-50 object-contain" />
        <div className="space-y-4 pt-2" role="radiogroup">
          {previewTiers.map((t) => <TierCard key={t.id} tier={t} selected={t.id === sel} onSelect={() => choose(t.id)} />)}
        </div>
        <p className="text-center text-xs text-ink-600">
          {s.savings > 0 ? <b className="text-emerald-700 tnum">Saves {money(s.savings)} ({s.percent}%)</b> : 'No saving vs regular price'}
          {draftDTO.freeShipping && ' · Free delivery'}
        </p>
      </div>

      {/* Editor */}
      <div className="card space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="flex-1 text-sm font-bold">{sel === 'new' ? 'New offer' : `Edit: ${selTier?.label ?? ''}`}{selTier && !selTier.active && <span className="ml-2 rounded-full bg-ink-100 px-2 text-[10px] text-ink-500">hidden</span>}</h3>
          {selTier && (
            <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void act(moveBundleTier(selTier.id, -1), 'Moved')} aria-label="Move up"><ArrowUp size={14} /></button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void act(moveBundleTier(selTier.id, 1), 'Moved')} aria-label="Move down"><ArrowDown size={14} /></button>
              <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={async () => { if (confirm('Delete this offer? Past orders keep their prices.')) { if (await act(deleteBundleTier(selTier.id), 'Offer deleted') !== null) choose('new'); } }} aria-label="Delete"><Trash2 size={14} /></button>
            </>
          )}
          <button type="button" className="btn btn-outline btn-sm" onClick={() => choose('new')}><Plus size={14} /> New offer</button>
        </div>

        <div className="flex gap-1 rounded-xl bg-ink-100/70 p-1 text-sm" role="tablist">
          {([['single', 'Single product × qty'], ['combo', 'Multi-product combo']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={mode === k} onClick={() => switchMode(k)}
              className={cn('flex-1 rounded-lg px-3 py-1.5 font-medium transition', mode === k ? 'bg-white shadow-sm' : 'text-ink-600')}>{l}</button>
          ))}
        </div>

        {mode === 'single' ? (
          <>
            {!pageVariant && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Link a product in “Page & SEO” – single offers use its price and stock.</p>}
            <Num label="Quantity" value={Number(draft.qty)} min={1} max={50} onChange={(v) => setDraft({ ...draft, qty: Math.max(1, Math.round(v ?? 1)) })} />
          </>
        ) : (
          <ComboRows items={draft.comboItems} products={d.products} onChange={(comboItems) => setDraft({ ...draft, comboItems })} />
        )}
        {unresolved && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">A product or option in this offer is not available – fix it before saving.</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <Text label="Label" value={draft.label} max={80} onChange={(label) => setDraft({ ...draft, label })} placeholder={mode === 'combo' ? 'Carrier + Guide combo' : '2x Duo pack'} />
          <Text label="Badge" value={draft.badgeText ?? ''} max={40} onChange={(badgeText) => setDraft({ ...draft, badgeText })} placeholder="Most popular" />
          <Num label="Bundle price (৳, total)" value={Number(draft.price)} min={0} onChange={(v) => setDraft({ ...draft, price: Math.max(0, Math.round(v ?? 0)) })}
            hint={listTotal ? `Regular total: ${money(listTotal)}${draftItems.length > 1 ? ` (${draftItems.map((i) => money(i.price * i.qty)).join(' + ')})` : ''}` : undefined} />
          <Num label="Compare-at price (৳, strikethrough)" value={draft.compareAtPrice === undefined || draft.compareAtPrice === null ? null : Number(draft.compareAtPrice)} min={0} onChange={(v) => setDraft({ ...draft, compareAtPrice: v === null ? null : Math.round(v) })} hint="Empty = regular total" />
          <Text label="Per-unit label" value={draft.perUnitLabel ?? ''} max={60} onChange={(perUnitLabel) => setDraft({ ...draft, perUnitLabel })} placeholder={mode === 'combo' ? 'Optional' : 'Auto: ৳X each'} />
          <Text label="Gift text" value={draft.giftText ?? ''} max={80} onChange={(giftText) => setDraft({ ...draft, giftText })} placeholder="Free gift guide" />
        </div>
        <ImageInput label="Offer image (replaces the hero image when selected)" value={draft.thumbnailUrl ?? ''} media={[...new Set([...media, ...draftItems.map((i) => i.image).filter(Boolean)])]} onChange={(thumbnailUrl) => setDraft({ ...draft, thumbnailUrl })} />
        <div className="flex flex-wrap gap-x-6">
          <Toggle label="Free delivery" checked={!!draft.freeShipping} onChange={(freeShipping) => setDraft({ ...draft, freeShipping })} />
          <Toggle label="Selected by default" checked={!!draft.isDefault} onChange={(isDefault) => setDraft({ ...draft, isDefault })} />
          <Toggle label="Active (visible)" checked={draft.active !== false} onChange={(active) => setDraft({ ...draft, active })} />
        </div>
        <div className="flex items-center gap-3">
          <button type="button" className="btn btn-dark btn-sm" disabled={busy || unresolved || (mode === 'combo' && !draft.comboItems.length)} onClick={() => void save()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save offer</button>
          <Status msg={msg} />
        </div>
        <p className="text-[11px] text-ink-400">Checkout re-reads price, products, quantities and free delivery from this saved offer and deducts stock for every product – the browser can’t change them.</p>
      </div>
    </div>
  );
}

// ───────── Reviews ─────────

const blankReview = (): ReviewInput => ({ reviewerName: '', rating: 5, title: '', comment: '', source: 'MESSENGER', avatarUrl: '', screenshotUrls: [], verifiedLabel: '', isFeatured: false, shared: false });
const reviewInput = (r: ReviewDTO): ReviewInput => ({ reviewerName: r.reviewerName, rating: r.rating, title: r.title, comment: r.comment, source: r.source, avatarUrl: r.avatarUrl, screenshotUrls: r.screenshotUrls, verifiedLabel: r.verifiedLabel, isFeatured: r.isFeatured, shared: r.shared });

function ReviewsPanel({ d }: { d: AdminLandingData }) {
  const { act, msg } = useAct();
  const [edit, setEdit] = useState<string | null>(null); // review id | 'new'
  const [f, setF] = useState<ReviewInput>(blankReview());
  const [busy, setBusy] = useState(false);
  const open = (id: string) => { setEdit(id); const r = d.reviews.find((x) => x.id === id); setF(r ? reviewInput(r) : blankReview()); };
  const save = async () => {
    setBusy(true);
    const r = await act(saveLandingReview(d.id, f, edit && edit !== 'new' ? edit : undefined), 'Review saved');
    if (r !== null) setEdit(null);
    setBusy(false);
  };
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_minmax(0,460px)]">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <p className="flex-1 text-sm text-ink-500"><span className="tnum">{d.reviews.length}</span> reviews (featured first)</p>
          <button type="button" className="btn btn-dark btn-sm" onClick={() => open('new')}><Plus size={14} /> Add review</button>
        </div>
        {d.reviews.map((r, i) => (
          <div key={r.id} className={cn('card flex items-start gap-3 p-3', edit === r.id && 'ring-2 ring-brand-500')}>
            {r.screenshotUrls[0]
              ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.screenshotUrls[0]} alt="" className="h-14 w-11 shrink-0 rounded-md object-cover object-top" />
              : <span className="flex h-14 w-11 shrink-0 items-center justify-center rounded-md bg-ink-100 text-xs font-bold text-ink-500">{r.rating}★</span>}
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => open(r.id)}>
              <p className="flex items-center gap-1.5 text-sm font-semibold">{r.reviewerName}{r.isFeatured && <Star size={12} className="fill-amber-400 text-amber-400" />}
                <span className="rounded-full bg-ink-100 px-1.5 text-[10px] font-medium text-ink-600">{REVIEW_SOURCE_LABEL[r.source]}</span>
                {r.shared && <span className="rounded-full bg-brand-50 px-1.5 text-[10px] font-medium text-brand-700">shared</span>}
              </p>
              <p className="line-clamp-2 text-xs text-ink-500">{r.comment || `${r.screenshotUrls.length} screenshot(s)`}</p>
            </button>
            <span className="flex">
              <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => void act(moveLandingReview(d.id, r.id, -1), 'Moved')} aria-label="Move up"><ArrowUp size={14} /></button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={i === d.reviews.length - 1} onClick={() => void act(moveLandingReview(d.id, r.id, 1), 'Moved')} aria-label="Move down"><ArrowDown size={14} /></button>
              <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={() => { if (confirm(r.shared ? 'This review is shared with every page of the product. Delete everywhere?' : 'Delete this review?')) void act(deleteLandingReview(d.id, r.id), 'Review deleted'); }} aria-label="Delete"><Trash2 size={14} /></button>
            </span>
          </div>
        ))}
        {!d.reviews.length && <p className="card p-6 text-center text-sm text-ink-500">No reviews yet. Add text reviews or Messenger / WhatsApp screenshots.</p>}
      </div>

      {edit && (
        <div className="card space-y-3 p-5 lg:sticky lg:top-20 lg:h-fit">
          <h3 className="text-sm font-bold">{edit === 'new' ? 'New review' : 'Edit review'}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Text label="Reviewer name" value={f.reviewerName} max={80} onChange={(reviewerName) => setF({ ...f, reviewerName })} />
            <Num label="Rating (1–5)" value={Number(f.rating)} min={1} max={5} onChange={(v) => setF({ ...f, rating: Math.min(5, Math.max(1, Math.round(v ?? 5))) })} />
            <Select label="Source" value={f.source ?? 'MANUAL'} onChange={(source) => setF({ ...f, source })} options={REVIEW_SOURCES.map((s) => ({ value: s, label: REVIEW_SOURCE_LABEL[s] }))} />
            <Text label="Verified label" value={f.verifiedLabel ?? ''} max={60} onChange={(verifiedLabel) => setF({ ...f, verifiedLabel })} placeholder="Verified Buyer / Messenger Chat" />
          </div>
          <Text label="Title" value={f.title ?? ''} max={120} onChange={(title) => setF({ ...f, title })} />
          <Area label="Comment" value={f.comment ?? ''} max={3000} onChange={(comment) => setF({ ...f, comment })} />
          <ImageList label="Screenshots (Messenger / WhatsApp)" value={f.screenshotUrls ?? []} max={12} onChange={(screenshotUrls) => setF({ ...f, screenshotUrls })} hint="Shown full-size in a lightbox on the page." />
          <ImageInput label="Avatar (optional)" value={f.avatarUrl ?? ''} onChange={(avatarUrl) => setF({ ...f, avatarUrl })} />
          <Toggle label="Featured (shown first)" checked={!!f.isFeatured} onChange={(isFeatured) => setF({ ...f, isFeatured })} />
          <Toggle label="Share with all landing pages of this product" checked={!!f.shared} onChange={(shared) => setF({ ...f, shared })} />
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-dark btn-sm" disabled={busy} onClick={() => void save()}>{busy ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save review</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}>Cancel</button>
            <Status msg={msg} />
          </div>
        </div>
      )}
    </div>
  );
}

// ───────── Shell ─────────

export function LandingBuilder({ d }: { d: AdminLandingData }) {
  const router = useRouter();
  const { act, msg, pending } = useAct();
  const [tab, setTab] = useState<Tab>('sections');
  const product = d.products.find((p) => p.id === d.productId) ?? null;
  const media = useMemo(() => (product ? [...new Set([...product.variants.flatMap((v) => v.images), ...product.images])] : []), [product]);
  const previewHref = `/lp/${d.slug}?preview=${d.previewToken}`;
  const tabs: { k: Tab; label: string; n?: number }[] = [
    { k: 'sections', label: 'Sections', n: d.sections.length }, { k: 'offers', label: 'Offers (combos)', n: d.tiers.length },
    { k: 'reviews', label: 'Reviews', n: d.reviews.length }, { k: 'page', label: 'Page & SEO' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link href="/admin/landing-pages" className="text-xs text-ink-500 hover:text-ink-800">← Landing pages</Link>
          <h1 className="flex items-center gap-2 truncate text-2xl font-bold tracking-tight">
            {d.title}
            <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', d.published ? 'bg-sage-100 text-sage-800' : 'bg-ink-100 text-ink-600')}>{d.published ? 'Live' : 'Draft'}</span>
            {pending && <Loader2 size={16} className="animate-spin text-ink-400" />}
          </h1>
          <p className="text-xs text-ink-500">/lp/{d.slug} · <span className="tnum">{d.orders}</span> orders</p>
        </div>
        <Status msg={msg} />
        <a href={previewHref} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm"><Eye size={14} /> Preview</a>
        <button type="button" className="btn btn-ghost btn-sm" title="New preview link (old one stops working)" onClick={() => void act(regeneratePreviewToken(d.id), 'New preview link')}><RefreshCw size={14} /></button>
        {d.published && <a href={`/lp/${d.slug}`} target="_blank" rel="noreferrer" className="btn btn-outline btn-sm"><ExternalLink size={14} /> Live</a>}
        <button type="button" className="btn btn-outline btn-sm" onClick={async () => { const r = await act(duplicateLandingPage(d.id), 'Duplicated'); if (r) router.push(`/admin/landing-pages/${r.id}`); }}><Copy size={14} /> Duplicate</button>
        <button type="button" className={cn('btn btn-sm', d.published ? 'btn-outline' : 'btn-dark')} onClick={() => void act(setLandingPublished(d.id, !d.published), d.published ? 'Unpublished' : 'Published')}>
          {d.published ? 'Unpublish' : 'Publish'}
        </button>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-ink-100/70 p-1" role="tablist">
        {tabs.map((t) => (
          <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} onClick={() => setTab(t.k)}
            className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-medium transition', tab === t.k ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900')}>
            {t.label}{t.n !== undefined && <span className="text-xs text-ink-400 tnum">{t.n}</span>}
          </button>
        ))}
      </div>

      {tab === 'page' && <PagePanel key={hash([d.slug, d.title, d.productId, d.variantId, d.accentColor, d.ctaLabel, d.showStockBadge, d.seoTitle, d.seoDescription, d.ogImageUrl])} d={d} />}
      {tab === 'sections' && <SectionsPanel d={d} media={media} />}
      {tab === 'offers' && <OffersPanel d={d} media={media} />}
      {tab === 'reviews' && <ReviewsPanel key={hash(d.reviews)} d={d} />}
    </div>
  );
}
