'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ShoppingBag, Truck } from 'lucide-react';
import { cn, money } from '@/lib/utils';
import { useTrack, NoTrack } from '@/components/store/tracking';
import { eventIds, landingEventParams } from '@/lib/landing/event-ids';
import { tierSavings } from '@/lib/landing/pricing';
import type { SectionConfigMap } from '@/lib/landing/sections';
import type { LandingViewData, TierDTO } from '@/lib/landing/types';
import { bundlesInStock, itemsListTotal, trackItems } from '@/lib/landing/combo';
import { captureAttribution, firstTime, sessionKey } from './lp-client';
import { LP_CSS } from './lp-css';
import { TierCard } from './TierCard';
import { Lightbox } from './Lightbox';
import { Stars, Reviews } from './Reviews';
import { Custom, Faq, Features, Gallery, Guarantee, OfferBanner } from './Sections';

const BADGE: Record<SectionConfigMap['HERO']['trustBadges'][number], { t: string; c: string }> = {
  COD: { t: 'Cash on Delivery', c: 'bg-ink-900 text-white' },
  BKASH: { t: 'bKash', c: 'bg-[#E2136E] text-white' },
  NAGAD: { t: 'Nagad', c: 'bg-[#F6921E] text-white' },
  VISA: { t: 'VISA', c: 'bg-[#1A1F71] text-white' },
  MASTERCARD: { t: 'Mastercard', c: 'bg-[#EB001B] text-white' },
  AMEX: { t: 'AMEX', c: 'bg-[#2E77BB] text-white' },
  SSL: { t: 'SSL Secure', c: 'bg-emerald-600 text-white' },
};

export function TrustBadges({ items }: { items: SectionConfigMap['HERO']['trustBadges'] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5">
      {items.map((b) => <span key={b} className={cn('rounded px-2 py-1 text-[10px] font-bold uppercase leading-none tracking-wide', BADGE[b].c)}>{BADGE[b].t}</span>)}
    </div>
  );
}

type CtaState = { label: string; blocked: string | null; onClick: () => void; notice: string };

function Hero({ view, cfg, tier, setTier, cta }: {
  view: LandingViewData; cfg: SectionConfigMap['HERO']; tier: TierDTO | null; setTier: (t: TierDTO) => void; cta: CtaState;
}) {
  const base = useMemo(() => {
    const own = cfg.images.filter(Boolean);
    const list = own.length ? own : view.product?.images.length ? view.product.images
      : [...new Set(view.tiers.flatMap((t) => [t.thumbnailUrl, ...t.items.map((i) => i.image)]).filter(Boolean))]; // combo-only page
    return list.length ? list : ['/placeholder.svg'];
  }, [cfg.images, view.product, view.tiers]);
  const [main, setMain] = useState(tier?.thumbnailUrl || base[0]);
  const [box, setBox] = useState(false);
  const s = tier ? tierSavings(tier, itemsListTotal(tier.items)) : null;
  const inStock = tier ? bundlesInStock(tier.items) : 0;
  const lowAt = view.variant?.lowStockAt ?? 5;
  const title = cfg.title || view.product?.name || view.title;
  const all = useMemo(() => [main, ...base.filter((b) => b !== main)], [main, base]);
  const stripIdx = base.indexOf(main);

  const pick = (t: TierDTO) => {
    setTier(t);
    if (t.thumbnailUrl) setMain(t.thumbnailUrl); // tier image takes over the hero; strip clicks still work
  };
  const step = (d: number) => setMain(base[((stripIdx < 0 ? 0 : stripIdx) + d + base.length) % base.length]);

  return (
    <section className="bg-white">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 md:grid-cols-[1.1fr_1fr] md:gap-10 md:py-10">
        {/* Gallery */}
        <div className="min-w-0">
          <button type="button" onClick={() => setBox(true)} className="block w-full overflow-hidden rounded-2xl bg-ink-50" aria-label="Open image">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={main} src={main} alt={title} className="aspect-square w-full animate-fadeIn object-contain" />
          </button>
          {base.length > 1 && (
            <div className="mt-3 flex items-center gap-2">
              <button type="button" onClick={() => step(-1)} className="hidden rounded-full p-1 text-ink-400 hover:text-ink-700 sm:block" aria-label="Previous image"><ChevronLeft size={18} /></button>
              <div className="flex flex-1 gap-2 overflow-x-auto pb-1">
                {base.map((g, i) => (
                  <button key={g + i} type="button" onClick={() => setMain(g)} aria-label={`Image ${i + 1}`}
                    className={cn('h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition sm:h-20 sm:w-20', g === main ? 'border-[color:var(--lp-accent)]' : 'border-transparent opacity-75 hover:opacity-100')}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => step(1)} className="hidden rounded-full p-1 text-ink-400 hover:text-ink-700 sm:block" aria-label="Next image"><ChevronRight size={18} /></button>
            </div>
          )}
        </div>

        {/* Buy box */}
        <div className="min-w-0">
          {cfg.ratingCount > 0 && (
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-600">
              <Stars value={cfg.ratingValue} size={13} />
              <span className="font-bold text-ink-900 tnum">{cfg.ratingValue.toFixed(2).replace(/0$/, '')}/5</span> from
              <span className="font-bold text-ink-900 tnum">{cfg.ratingCount.toLocaleString('en-US')}</span> {cfg.ratingText}
            </p>
          )}
          <h1 className="mt-2 text-2xl font-bold leading-tight text-ink-900 sm:text-3xl">{title}</h1>
          {!!cfg.bullets.length && (
            <ul className="mt-3 space-y-1.5">
              {cfg.bullets.map((b, i) => <li key={i} className="flex gap-2 text-sm text-ink-700"><span className="w-5 shrink-0 text-center">{b.icon || '✓'}</span><span>{b.text}</span></li>)}
            </ul>
          )}

          {!!view.tiers.length && (
            <div className="mt-5">
              <div className="mb-3 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-ink-800">
                <span className="h-px flex-1 bg-[color:var(--lp-accent)]" />{cfg.comboHeading}<span className="h-px flex-1 bg-[color:var(--lp-accent)]" />
              </div>
              <div className="space-y-4" role="radiogroup" aria-label={cfg.comboHeading}>
                {view.tiers.map((t) => <TierCard key={t.id} tier={t} selected={t.id === tier?.id} onSelect={() => pick(t)} />)}
              </div>
              {tier && s && (s.savings > 0 || tier.freeShipping) && (
                <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm">
                  {s.savings > 0 && <span className="font-bold text-emerald-700 tnum">You save {money(s.savings)} ({s.percent}%)</span>}
                  {tier.freeShipping && <span className="inline-flex items-center gap-1 font-semibold text-[color:var(--lp-accent)]"><Truck size={14} /> Free delivery</span>}
                </p>
              )}
            </div>
          )}

          {view.showStockBadge && tier && (
            <p className="mt-4 flex items-center gap-2 text-xs text-ink-600">
              <span className={cn('h-2 w-2 rounded-full', inStock <= 0 ? 'bg-red-500' : inStock <= lowAt ? 'animate-pulse bg-red-500' : 'bg-emerald-500')} />
              {inStock <= 0 ? 'Out of stock' : inStock <= lowAt ? <span>Only <b className="tnum">{inStock}</b> left at this price.</span> : 'In stock · ready to ship'}
            </p>
          )}

          {/* Desktop CTA (mobile uses the single sticky bar) */}
          <button type="button" onClick={cta.onClick} disabled={!!cta.blocked}
            className="mt-4 hidden w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--lp-accent)] py-4 text-base font-bold uppercase tracking-wide text-white shadow-lg transition hover:brightness-110 disabled:opacity-50 md:flex">
            <ShoppingBag size={18} /> {cta.blocked ?? cta.label}
          </button>
          {cta.notice && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{cta.notice}</p>}
          <div className="mt-4"><TrustBadges items={cfg.trustBadges} /></div>
          {cfg.trustNote && <p className="mt-2 text-center text-xs text-ink-500">{cfg.trustNote}</p>}
        </div>
      </div>
      {box && <Lightbox images={all} onClose={() => setBox(false)} />}
    </section>
  );
}

export function LandingView({ view }: { view: LandingViewData }) {
  const router = useRouter();
  const { track } = useTrack();
  const initial = view.tiers.find((t) => t.isDefault) ?? view.tiers[0] ?? null;
  const [tier, setTier] = useState<TierDTO | null>(initial);
  const [notice, setNotice] = useState('');
  const [going, setGoing] = useState(false);

  // ViewContent: deterministic id (vc_<lp>_<session>) shared with CAPI via /api/track; never in preview.
  useEffect(() => {
    const t = initial;
    if (view.preview || !t || !t.items.length) return;
    captureAttribution(view.id);
    const eventId = eventIds.viewContent(view.id, sessionKey());
    if (!firstTime(eventId)) return;
    track('ViewContent', { ...landingEventParams({ items: trackItems(t.items), name: view.product?.name ?? t.label, value: t.price, landingPageId: view.id, tierId: t.id, tierLabel: t.label }) }, { eventId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.id]);

  const blocked = !tier ? 'Select a pack' : !tier.items.length || tier.items.some((i) => !i.available) ? 'Not available' : bundlesInStock(tier.items) < 1 ? 'Out of stock' : null;

  const onCta = () => {
    if (!tier || blocked || going) return;
    if (view.preview) {
      setNotice('Preview mode: tracking is off and checkout opens only after the page is published.');
      return;
    }
    const attr = captureAttribution(view.id);
    const sk = sessionKey();
    const eventId = eventIds.addToCart(view.id, tier.id, sk);
    if (firstTime(eventId)) {
      track('AddToCart', { ...landingEventParams({ items: trackItems(tier.items), name: tier.isCombo ? tier.label : view.product?.name, value: tier.price, landingPageId: view.id, tierId: tier.id, tierLabel: tier.label }) }, { eventId });
    }
    setGoing(true);
    const q = new URLSearchParams({ lp: view.id, tier: tier.id, ...(attr.token ? { at: attr.token } : {}) });
    router.push(`/checkout?${q}`);
  };

  const cta: CtaState = { label: view.ctaLabel, blocked, onClick: onCta, notice };

  return (
    <div className="lp-root pb-24 md:pb-0" style={{ ['--lp-accent' as string]: view.accent }}>
      <style dangerouslySetInnerHTML={{ __html: LP_CSS }} />
      {view.preview && <NoTrack />}
      {view.preview && (
        <div className="bg-amber-400 px-3 py-1.5 text-center text-xs font-bold text-ink-900">PREVIEW · not published · Pixel/CAPI disabled</div>
      )}
      {view.sections.map((s) => {
        switch (s.type) {
          case 'OFFER_BANNER': return <OfferBanner key={s.id} id={s.id} cfg={s.config} />;
          case 'HERO': return <Hero key={s.id} view={view} cfg={s.config} tier={tier} setTier={setTier} cta={cta} />;
          case 'FAQ': return <Faq key={s.id} cfg={s.config} />;
          case 'FEATURES': return <Features key={s.id} cfg={s.config} />;
          case 'GALLERY': return <Gallery key={s.id} cfg={s.config} />;
          case 'GUARANTEE': return <Guarantee key={s.id} cfg={s.config} />;
          case 'REVIEWS': return <Reviews key={s.id} cfg={s.config} view={view} />;
          case 'CUSTOM': return <Custom key={s.id} cfg={s.config} />;
          default: return null;
        }
      })}

      {/* Mobile: ONE sticky primary CTA, nothing else */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white/95 p-3 backdrop-blur md:hidden">
        <button type="button" onClick={onCta} disabled={!!blocked || going}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[color:var(--lp-accent)] py-3.5 text-base font-bold uppercase tracking-wide text-white disabled:opacity-50">
          {blocked ?? (tier ? `${view.ctaLabel} · ${money(tier.price)}` : view.ctaLabel)}
        </button>
      </div>
    </div>
  );
}
