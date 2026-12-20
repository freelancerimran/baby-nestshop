'use client';
import { useState } from 'react';
import { BadgeCheck, MessageCircle, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SectionConfigMap } from '@/lib/landing/sections';
import { REVIEW_SOURCE_LABEL, type LandingViewData, type ReviewDTO, type ReviewSource } from '@/lib/landing/types';
import { Lightbox } from './Lightbox';

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5 text-amber-400" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(value) ? 'fill-current' : 'opacity-30'} />)}
    </span>
  );
}

const chatSource = (s: ReviewSource) => s === 'MESSENGER' || s === 'WHATSAPP' || s === 'FACEBOOK';

function ReviewCard({ r, onShot }: { r: ReviewDTO; onShot: (urls: string[], i: number) => void }) {
  return (
    <article className="flex flex-col rounded-xl border border-ink-100 bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,0,0,.15)]">
      <div className="flex items-center gap-2.5">
        {r.avatarUrl
          ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={r.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
          : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[color:var(--lp-soft)] text-xs font-bold text-[color:var(--lp-accent)]">{r.reviewerName.slice(0, 1).toUpperCase()}</span>}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink-900">{r.reviewerName}</p>
          <Stars value={r.rating} size={12} />
        </div>
      </div>
      {(r.verifiedLabel || r.source !== 'MANUAL') && (
        <span className="mt-2 inline-flex w-fit items-center gap-1 rounded-full bg-[color:var(--lp-soft)] px-2 py-0.5 text-[11px] font-semibold text-[color:var(--lp-accent)]">
          {chatSource(r.source) ? <MessageCircle size={11} /> : <BadgeCheck size={11} />}
          {r.verifiedLabel || REVIEW_SOURCE_LABEL[r.source]}
        </span>
      )}
      {r.title && <p className="mt-2 text-sm font-bold">{r.title}</p>}
      {r.comment && <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-600">{r.comment}</p>}
      {!!r.screenshotUrls.length && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {r.screenshotUrls.slice(0, 6).map((u, i) => (
            <button key={u + i} type="button" onClick={() => onShot(r.screenshotUrls, i)} className="relative overflow-hidden rounded-lg border border-ink-100" aria-label="View screenshot">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={u} alt="" loading="lazy" className="aspect-[3/4] w-full object-cover object-top" />
            </button>
          ))}
        </div>
      )}
    </article>
  );
}

export function Reviews({ cfg, view }: { cfg: SectionConfigMap['REVIEWS']; view: LandingViewData }) {
  const [items, setItems] = useState(view.reviews.items);
  const [total, setTotal] = useState(view.reviews.total);
  const [page, setPage] = useState(0);
  const [source, setSource] = useState<ReviewSource | ''>('');
  const [busy, setBusy] = useState(false);
  const [shots, setShots] = useState<{ urls: string[]; i: number } | null>(null);

  async function load(nextPage: number, src: ReviewSource | '') {
    setBusy(true);
    try {
      const q = new URLSearchParams({ lp: view.id, page: String(nextPage) });
      if (src) q.set('source', src);
      if (view.previewToken) q.set('preview', view.previewToken);
      const r = await fetch(`/api/lp/reviews?${q}`, { cache: 'no-store' });
      const j: { items?: ReviewDTO[]; total?: number } = await r.json();
      if (r.ok && j.items) {
        const got = j.items;
        setItems((cur) => (nextPage === 0 ? got : [...cur, ...got.filter((x) => !cur.some((c) => c.id === x.id))]));
        setTotal(j.total ?? 0);
        setPage(nextPage);
      }
    } finally {
      setBusy(false);
    }
  }

  if (!view.reviews.total) return null;
  const filterOn = cfg.showSourceFilter && view.reviews.sources.length > 1;
  return (
    <section className="bg-white px-4 py-10 sm:py-14">
      <div className="mx-auto max-w-4xl">
        <h2 className="text-center text-2xl font-bold text-ink-900 sm:text-3xl">{cfg.heading}</h2>
        {cfg.subheading && <p className="mt-1 text-center text-sm text-ink-500">{cfg.subheading}</p>}
        {cfg.showSummary && (
          <p className="mt-4 flex items-center justify-center gap-2 text-sm font-bold">
            <Stars value={view.reviews.average} size={16} /> <span className="tnum">{view.reviews.average.toFixed(1)}</span> · <span className="tnum">{view.reviews.total.toLocaleString('en-US')}</span> reviews
          </p>
        )}
        {filterOn && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {(['', ...view.reviews.sources] as (ReviewSource | '')[]).map((s) => (
              <button key={s || 'all'} type="button" disabled={busy} onClick={() => { setSource(s); void load(0, s); }}
                className={cn('rounded-full border px-3.5 py-1.5 text-xs font-semibold transition', source === s ? 'border-[color:var(--lp-accent)] bg-[color:var(--lp-accent)] text-white' : 'border-ink-200 text-ink-600 hover:border-ink-400')}>
                {s ? REVIEW_SOURCE_LABEL[s] : 'All'}
              </button>
            ))}
          </div>
        )}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => <ReviewCard key={r.id} r={r} onShot={(urls, i) => setShots({ urls, i })} />)}
        </div>
        {items.length < total && (
          <button type="button" disabled={busy} onClick={() => void load(page + 1, source)}
            className="mt-6 w-full rounded-lg bg-[color:var(--lp-mint)] py-3 text-sm font-bold text-[color:var(--lp-accent)] transition hover:brightness-95 disabled:opacity-60">
            {busy ? 'Loading…' : 'Load more reviews'}
          </button>
        )}
      </div>
      {shots && <Lightbox images={shots.urls} start={shots.i} onClose={() => setShots(null)} />}
    </section>
  );
}
