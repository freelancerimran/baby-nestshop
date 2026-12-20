'use client';
import { useEffect, useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SectionConfigMap } from '@/lib/landing/sections';
import { markdownToHtml, sanitizeAdminHtml } from './markdown';
import { Lightbox } from './Lightbox';

type Tone = 'light' | 'dark';

/** Curved wave edge used between light and dark bands (reference rhythm). */
function Wave({ flip }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 1440 40" preserveAspectRatio="none" aria-hidden className={cn('block h-5 w-full sm:h-8', flip && 'rotate-180')}>
      <path d="M0 40 C 480 0 960 0 1440 22 L1440 40 Z" fill="var(--lp-accent)" />
    </svg>
  );
}

export function Band({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  if (tone === 'dark') {
    return (
      <section className="relative">
        <Wave />
        <div className={cn('bg-[color:var(--lp-accent)] text-white', className)}>{children}</div>
        <Wave flip />
      </section>
    );
  }
  return <section className={cn('bg-white text-[color:var(--lp-ink)]', className)}>{children}</section>;
}

const H2 = ({ children, tone }: { children: React.ReactNode; tone: Tone }) => (
  <h2 className={cn('text-center text-2xl font-bold leading-tight sm:text-3xl', tone === 'dark' ? 'text-white' : 'text-[color:var(--lp-accent)]')}>{children}</h2>
);

// ── Top offer banner + countdown ──

function useCountdown(cfg: SectionConfigMap['OFFER_BANNER'], key: string) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!cfg.countdown) return;
    let end = 0;
    if (cfg.countdownMode === 'FIXED') {
      end = Date.parse(cfg.countdownEndsAt) || 0;
    } else {
      const k = `bn_cd_${key}`;
      try { end = Number(localStorage.getItem(k)) || 0; } catch { /* ignore */ }
      if (end < Date.now()) {
        end = Date.now() + cfg.evergreenMinutes * 60_000;
        try { localStorage.setItem(k, String(end)); } catch { /* ignore */ }
      }
    }
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [cfg.countdown, cfg.countdownMode, cfg.countdownEndsAt, cfg.evergreenMinutes, key]);
  return left;
}

export function OfferBanner({ cfg, id }: { cfg: SectionConfigMap['OFFER_BANNER']; id: string }) {
  const left = useCountdown(cfg, id);
  const showTimer = cfg.countdown && left !== null && left > 0;
  const parts = left !== null ? [Math.floor(left / 3_600_000), Math.floor((left % 3_600_000) / 60_000), Math.floor((left % 60_000) / 1000)] : [0, 0, 0];
  return (
    <div className="px-3 py-2 text-center" style={{ background: cfg.bgColor, color: cfg.textColor }}>
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <span className="text-sm font-bold uppercase tracking-wide sm:text-base">{cfg.text}</span>
        {showTimer && (
          <span className="flex gap-1" aria-label="Time left">
            {parts.map((n, i) => (
              <span key={i} className="flex min-w-[40px] flex-col items-center rounded-md bg-white/20 px-1.5 py-0.5 leading-none">
                <span className="text-base font-bold tnum">{String(n).padStart(2, '0')}</span>
                <span className="mt-0.5 text-[9px] font-semibold uppercase opacity-90">{['Hrs', 'Mins', 'Secs'][i]}</span>
              </span>
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

// ── FAQ ──

export function Faq({ cfg }: { cfg: SectionConfigMap['FAQ'] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!cfg.items.length) return null;
  const dark = cfg.tone === 'dark';
  return (
    <Band tone={cfg.tone} className="px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl">
        <H2 tone={cfg.tone}>{cfg.heading}</H2>
        <ul className="mt-6">
          {cfg.items.map((it, i) => (
            <li key={i} className={cn('border-b', dark ? 'border-white/20' : 'border-ink-200')}>
              <button type="button" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="flex w-full items-center gap-3 py-4 text-left text-sm font-bold sm:text-[15px]">
                <span className="flex-1">{it.q}</span>
                <ChevronDown size={18} className={cn('shrink-0 transition', open === i && 'rotate-180')} />
              </button>
              {open === i && <p className={cn('animate-fadeIn whitespace-pre-line pb-4 text-sm leading-relaxed', dark ? 'text-white/85' : 'text-ink-600')}>{it.a}</p>}
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

// ── Feature / problem-solution zig-zag ──

export function Features({ cfg }: { cfg: SectionConfigMap['FEATURES'] }) {
  return (
    <>
      {cfg.blocks.map((b, i) => (
        <Band key={i} tone={b.tone} className="px-4 py-10 sm:py-14">
          <div className={cn('mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-2 md:gap-12', b.imageSide === 'left' && 'md:[&>*:first-child]:order-2')}>
            <div className="text-center">
              <h2 className={cn('text-2xl font-bold leading-tight sm:text-3xl', b.tone === 'dark' ? 'text-white' : 'text-[color:var(--lp-accent)]')}>{b.heading}</h2>
              <p className={cn('mx-auto mt-4 max-w-md whitespace-pre-line text-sm leading-relaxed sm:text-[15px]', b.tone === 'dark' ? 'text-white/85' : 'text-ink-600')}>{b.body}</p>
            </div>
            {b.imageUrl && (
              <div className="relative overflow-hidden rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.imageUrl} alt="" className="w-full object-cover" loading="lazy" />
                {b.beforeLabel && <span className="absolute left-2 top-2 rounded bg-[color:var(--lp-mint)] px-2 py-0.5 text-[11px] font-bold text-[color:var(--lp-accent)]">{b.beforeLabel}</span>}
                {b.afterLabel && <span className="absolute right-2 top-2 rounded bg-[color:var(--lp-mint)] px-2 py-0.5 text-[11px] font-bold text-[color:var(--lp-accent)]">{b.afterLabel}</span>}
              </div>
            )}
          </div>
        </Band>
      ))}
    </>
  );
}

// ── Real-life gallery ──

export function Gallery({ cfg }: { cfg: SectionConfigMap['GALLERY'] }) {
  const [box, setBox] = useState<number | null>(null);
  const items = cfg.items.filter((i) => i.url);
  const images = useMemo(() => items.filter((i) => i.kind === 'image').map((i) => i.url), [items]);
  if (!items.length) return null;
  return (
    <Band tone={cfg.tone} className="py-10 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="px-4"><H2 tone={cfg.tone}>{cfg.heading}</H2></div>
        <div className="mt-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:grid md:grid-cols-2 md:overflow-visible lg:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {items.map((it, i) => (
            <figure key={i} className="w-[85%] shrink-0 snap-center md:w-auto">
              {it.kind === 'video' ? (
                <video src={it.url} controls playsInline preload="metadata" className="aspect-square w-full rounded-xl bg-black object-cover" />
              ) : (
                <button type="button" onClick={() => setBox(images.indexOf(it.url))} className="block w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.url} alt={it.caption} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                </button>
              )}
              {it.caption && <figcaption className={cn('mt-2 text-center text-sm', cfg.tone === 'dark' ? 'text-white/85' : 'text-ink-600')}>{it.caption}</figcaption>}
            </figure>
          ))}
        </div>
      </div>
      {box !== null && box >= 0 && <Lightbox images={images} start={box} onClose={() => setBox(null)} />}
    </Band>
  );
}

// ── Guarantee ──

export function Guarantee({ cfg }: { cfg: SectionConfigMap['GUARANTEE'] }) {
  const dark = cfg.tone === 'dark';
  return (
    <Band tone={cfg.tone} className="px-4 py-10 sm:py-14">
      <div className="mx-auto grid max-w-5xl items-center gap-8 md:grid-cols-2 md:gap-12">
        {cfg.imageUrl && (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cfg.imageUrl} alt="" loading="lazy" className="w-full rounded-xl object-cover" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {cfg.badgeUrl && <img src={cfg.badgeUrl} alt="" className="absolute -right-2 -top-2 w-24 drop-shadow-lg sm:w-32" />}
          </div>
        )}
        <div className={cn(!cfg.imageUrl && 'md:col-span-2 text-center')}>
          <h2 className="text-xl font-bold leading-snug sm:text-2xl">
            {cfg.highlight && <span className={dark ? 'text-white' : 'text-[color:var(--lp-accent)]'}>{cfg.highlight} </span>}
            <span className={dark ? 'text-white' : 'text-ink-900'}>{cfg.headline}</span>
          </h2>
          {cfg.body && <p className={cn('mt-3 whitespace-pre-line text-sm leading-relaxed', dark ? 'text-white/85' : 'text-ink-600')}>{cfg.body}</p>}
          {cfg.footnote && <p className="mt-4 text-sm font-bold">{cfg.footnote}</p>}
        </div>
      </div>
    </Band>
  );
}

// ── Custom HTML / Markdown / spacer ──

export function Custom({ cfg }: { cfg: SectionConfigMap['CUSTOM'] }) {
  const html = useMemo(() => (cfg.mode === 'markdown' ? markdownToHtml(cfg.content) : cfg.mode === 'html' ? sanitizeAdminHtml(cfg.content) : ''), [cfg.mode, cfg.content]);
  if (cfg.mode === 'spacer') return <div aria-hidden style={{ height: cfg.height }} className={cfg.tone === 'dark' ? 'bg-[color:var(--lp-accent)]' : 'bg-white'} />;
  if (!html) return null;
  return (
    <Band tone={cfg.tone} className="px-4 py-8">
      <div className="lp-md mx-auto max-w-3xl text-sm sm:text-[15px]" dangerouslySetInnerHTML={{ __html: html }} />
    </Band>
  );
}
