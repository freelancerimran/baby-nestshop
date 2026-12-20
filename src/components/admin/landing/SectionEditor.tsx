'use client';
import type { SectionConfigMap } from '@/lib/landing/sections';
import type { AnySection } from '@/lib/landing/types';
import { Area, Color, ImageInput, ImageList, ListEditor, Num, Select, Text, Toggle } from './fields';

type Ed<K extends keyof SectionConfigMap> = { c: SectionConfigMap[K]; set: (c: SectionConfigMap[K]) => void; media: string[] };
const toneOpts = [{ value: 'light' as const, label: 'Light (white)' }, { value: 'dark' as const, label: 'Dark (accent band)' }];
const TRUST = ['COD', 'BKASH', 'NAGAD', 'VISA', 'MASTERCARD', 'AMEX', 'SSL'] as const;

function Banner({ c, set }: Ed<'OFFER_BANNER'>) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Text className="sm:col-span-2" label="Banner text" value={c.text} max={120} onChange={(text) => set({ ...c, text })} hint='e.g. "FREE DELIVERY" or "CHRISTMAS SAVINGS END IN:"' />
      <Color label="Background" value={c.bgColor} onChange={(bgColor) => set({ ...c, bgColor })} />
      <Color label="Text colour" value={c.textColor} onChange={(textColor) => set({ ...c, textColor })} />
      <div className="sm:col-span-2"><Toggle label="Show countdown timer" checked={c.countdown} onChange={(countdown) => set({ ...c, countdown })} /></div>
      {c.countdown && (
        <>
          <Select label="Countdown type" value={c.countdownMode} onChange={(countdownMode) => set({ ...c, countdownMode })}
            options={[{ value: 'EVERGREEN', label: 'Per visitor (restarts)' }, { value: 'FIXED', label: 'Fixed end date' }]} />
          {c.countdownMode === 'EVERGREEN'
            ? <Num label="Minutes per visitor" value={c.evergreenMinutes} min={1} max={10080} onChange={(v) => set({ ...c, evergreenMinutes: Math.max(1, Math.round(v ?? 180)) })} />
            : <Text label="Ends at (YYYY-MM-DDTHH:mm+06:00)" value={c.countdownEndsAt} max={40} onChange={(countdownEndsAt) => set({ ...c, countdownEndsAt })} placeholder="2026-12-31T23:59:00+06:00" />}
        </>
      )}
    </div>
  );
}

function Hero({ c, set, media }: Ed<'HERO'>) {
  return (
    <div className="space-y-4">
      <ImageList label="Gallery override" value={c.images} media={media} onChange={(images) => set({ ...c, images })} hint="Leave empty to use the product images. Selected combo images replace the main image automatically." />
      <Text label="Title (empty = product name)" value={c.title} max={160} onChange={(title) => set({ ...c, title })} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Num label="Rating (0–5)" value={c.ratingValue} min={0} max={5} step={0.01} onChange={(v) => set({ ...c, ratingValue: Math.min(5, Math.max(0, v ?? 0)) })} />
        <Num label="Rating count" value={c.ratingCount} min={0} onChange={(v) => set({ ...c, ratingCount: Math.max(0, Math.round(v ?? 0)) })} hint="0 hides the rating line" />
        <Text label="Rating text" value={c.ratingText} max={80} onChange={(ratingText) => set({ ...c, ratingText })} />
      </div>
      <ListEditor label="Bullets" items={c.bullets} max={12} addLabel="Add bullet" make={() => ({ icon: '✅', text: '' })} onChange={(bullets) => set({ ...c, bullets })}
        render={(b, s) => (
          <div className="grid grid-cols-[70px_1fr] gap-2">
            <Text label="Icon" value={b.icon} max={8} onChange={(icon) => s({ ...b, icon })} />
            <Text label="Text" value={b.text} max={160} onChange={(text) => s({ ...b, text })} />
          </div>
        )} />
      <Text label="Combo heading" value={c.comboHeading} max={80} onChange={(comboHeading) => set({ ...c, comboHeading })} hint="Combos themselves are edited in the Offers tab." />
      <div>
        <p className="mb-1 text-xs font-semibold text-ink-600">Trust / payment badges</p>
        <div className="flex flex-wrap gap-2">
          {TRUST.map((t) => {
            const on = c.trustBadges.includes(t);
            return (
              <button key={t} type="button" onClick={() => set({ ...c, trustBadges: on ? c.trustBadges.filter((x) => x !== t) : [...c.trustBadges, t] })}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-200 text-ink-600'}`}>{t}</button>
            );
          })}
        </div>
      </div>
      <Text label="Trust note (under badges)" value={c.trustNote} max={160} onChange={(trustNote) => set({ ...c, trustNote })} />
    </div>
  );
}

function Faq({ c, set }: Ed<'FAQ'>) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="Heading" value={c.heading} max={120} onChange={(heading) => set({ ...c, heading })} />
        <Select label="Background" value={c.tone} options={toneOpts} onChange={(tone) => set({ ...c, tone })} />
      </div>
      <ListEditor label="Questions" items={c.items} addLabel="Add question" make={() => ({ q: '', a: '' })} onChange={(items) => set({ ...c, items })}
        render={(it, s) => (
          <div className="space-y-2">
            <Text label="Question" value={it.q} max={300} onChange={(q) => s({ ...it, q })} />
            <Area label="Answer" value={it.a} max={3000} onChange={(a) => s({ ...it, a })} />
          </div>
        )} />
    </div>
  );
}

function Features({ c, set, media }: Ed<'FEATURES'>) {
  return (
    <ListEditor label="Blocks (alternate image left/right for the zig-zag look)" items={c.blocks} max={12} addLabel="Add block"
      make={(): SectionConfigMap['FEATURES']['blocks'][number] => ({ heading: '', body: '', imageUrl: '', imageSide: c.blocks.length % 2 ? 'right' : 'left', tone: 'light', beforeLabel: '', afterLabel: '' })}
      onChange={(blocks) => set({ ...c, blocks })}
      render={(b, s) => (
        <div className="space-y-2">
          <Text label="Heading" value={b.heading} max={200} onChange={(heading) => s({ ...b, heading })} />
          <Area label="Copy" value={b.body} max={3000} onChange={(body) => s({ ...b, body })} />
          <ImageInput label="Image" value={b.imageUrl} media={media} onChange={(imageUrl) => s({ ...b, imageUrl })} />
          <div className="grid gap-2 sm:grid-cols-4">
            <Select label="Image side" value={b.imageSide} options={[{ value: 'right', label: 'Right' }, { value: 'left', label: 'Left' }]} onChange={(imageSide) => s({ ...b, imageSide })} />
            <Select label="Background" value={b.tone} options={toneOpts} onChange={(tone) => s({ ...b, tone })} />
            <Text label="Left label" value={b.beforeLabel} max={40} onChange={(beforeLabel) => s({ ...b, beforeLabel })} placeholder="Before" />
            <Text label="Right label" value={b.afterLabel} max={40} onChange={(afterLabel) => s({ ...b, afterLabel })} placeholder="After" />
          </div>
        </div>
      )} />
  );
}

function Gallery({ c, set, media }: Ed<'GALLERY'>) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="Heading" value={c.heading} max={120} onChange={(heading) => set({ ...c, heading })} />
        <Select label="Background" value={c.tone} options={toneOpts} onChange={(tone) => set({ ...c, tone })} />
      </div>
      <ListEditor label="Photos / videos" items={c.items} addLabel="Add photo or video" make={(): SectionConfigMap['GALLERY']['items'][number] => ({ url: '', kind: 'image', caption: '' })} onChange={(items) => set({ ...c, items })}
        render={(it, s) => (
          <div className="space-y-2">
            <Select label="Type" value={it.kind} options={[{ value: 'image', label: 'Photo' }, { value: 'video', label: 'Video (MP4 URL)' }]} onChange={(kind) => s({ ...it, kind })} />
            {it.kind === 'image'
              ? <ImageInput label="Photo" value={it.url} media={media} onChange={(url) => s({ ...it, url })} />
              : <Text label="Video URL (.mp4)" value={it.url} max={1000} onChange={(url) => s({ ...it, url })} />}
            <Text label="Caption" value={it.caption} max={200} onChange={(caption) => s({ ...it, caption })} />
          </div>
        )} />
    </div>
  );
}

function Guarantee({ c, set, media }: Ed<'GUARANTEE'>) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <ImageInput label="Photo" value={c.imageUrl} media={media} onChange={(imageUrl) => set({ ...c, imageUrl })} />
        <ImageInput label="Badge / seal (PNG)" value={c.badgeUrl} onChange={(badgeUrl) => set({ ...c, badgeUrl })} />
        <Text label="Highlight (accent colour)" value={c.highlight} max={80} onChange={(highlight) => set({ ...c, highlight })} />
        <Text label="Headline" value={c.headline} max={160} onChange={(headline) => set({ ...c, headline })} />
      </div>
      <Area label="Copy" value={c.body} max={3000} onChange={(body) => set({ ...c, body })} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Text label="Bold footnote" value={c.footnote} max={200} onChange={(footnote) => set({ ...c, footnote })} />
        <Select label="Background" value={c.tone} options={toneOpts} onChange={(tone) => set({ ...c, tone })} />
      </div>
    </div>
  );
}

function ReviewsCfg({ c, set }: Ed<'REVIEWS'>) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Text label="Heading" value={c.heading} max={120} onChange={(heading) => set({ ...c, heading })} />
      <Text label="Subheading" value={c.subheading} max={200} onChange={(subheading) => set({ ...c, subheading })} />
      <Num label="Reviews per page" value={c.pageSize} min={3} max={30} onChange={(v) => set({ ...c, pageSize: Math.min(30, Math.max(3, Math.round(v ?? 9))) })} />
      <div className="space-y-1 sm:col-span-2">
        <Toggle label="Show rating summary" checked={c.showSummary} onChange={(showSummary) => set({ ...c, showSummary })} />
        <Toggle label="Show source filter (Messenger / WhatsApp …)" checked={c.showSourceFilter} onChange={(showSourceFilter) => set({ ...c, showSourceFilter })} />
        <Toggle label="Include shared product reviews" checked={c.includeProductReviews} onChange={(includeProductReviews) => set({ ...c, includeProductReviews })} hint="Reviews marked “shared” on any page of this product" />
      </div>
      <p className="text-xs text-ink-500 sm:col-span-2">Reviews themselves are managed in the Reviews tab.</p>
    </div>
  );
}

function CustomCfg({ c, set }: Ed<'CUSTOM'>) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Type" value={c.mode} options={[{ value: 'markdown', label: 'Markdown' }, { value: 'html', label: 'HTML' }, { value: 'spacer', label: 'Spacer' }]} onChange={(mode) => set({ ...c, mode })} />
        <Select label="Background" value={c.tone} options={toneOpts} onChange={(tone) => set({ ...c, tone })} />
      </div>
      {c.mode === 'spacer'
        ? <Num label="Height (px)" value={c.height} min={0} max={400} onChange={(v) => set({ ...c, height: Math.min(400, Math.max(0, Math.round(v ?? 32))) })} />
        : <Area label={c.mode === 'html' ? 'HTML (scripts and event handlers are stripped)' : 'Markdown (# heading, **bold**, - list, [link](url))'} rows={8} mono max={20000} value={c.content} onChange={(content) => set({ ...c, content })} />}
    </div>
  );
}

export function SectionEditor({ section, onChange, media }: { section: AnySection; onChange: (s: AnySection) => void; media: string[] }) {
  switch (section.type) {
    case 'OFFER_BANNER': return <Banner c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'HERO': return <Hero c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'FAQ': return <Faq c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'FEATURES': return <Features c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'GALLERY': return <Gallery c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'GUARANTEE': return <Guarantee c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'REVIEWS': return <ReviewsCfg c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    case 'CUSTOM': return <CustomCfg c={section.config} media={media} set={(config) => onChange({ ...section, config })} />;
    default: return null;
  }
}
