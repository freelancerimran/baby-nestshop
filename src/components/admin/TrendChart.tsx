'use client';
import { useState } from 'react';
import { num } from '@/lib/utils';

type Pt = { label: string; value: number; extra?: number };

/** Lightweight SVG area chart with hover tooltip (no chart library needed). */
export function TrendChart({ data, height = 220, valuePrefix = '৳', extraLabel }: { data: Pt[]; height?: number; valuePrefix?: string; extraLabel?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 200, P = { l: 6, r: 6, t: 14, b: 8 };
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
  const x = (i: number) => P.l + (data.length <= 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (data.length - 1));
  const y = (v: number) => P.t + (1 - v / nice) * (H - P.t - P.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const area = data.length ? `${line} L${x(data.length - 1).toFixed(1)},${H - P.b} L${x(0).toFixed(1)},${H - P.b} Z` : '';
  const h = hover !== null ? data[hover] : null;
  const labelEvery = Math.max(1, Math.ceil(data.length / 7));

  return (
    <div className="relative" style={{ height }}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-[calc(100%-22px)] w-full overflow-visible"
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const f = (e.clientX - r.left) / r.width;
          setHover(Math.min(data.length - 1, Math.max(0, Math.round(f * (data.length - 1)))));
        }}>
        <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#468B85" stopOpacity="0.22" /><stop offset="1" stopColor="#468B85" stopOpacity="0" /></linearGradient></defs>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => <line key={g} x1={P.l} x2={W - P.r} y1={y(nice * g)} y2={y(nice * g)} stroke="#E5E7EB" strokeWidth="1" strokeDasharray={g === 0 ? '' : '3 4'} vectorEffect="non-scaling-stroke" />)}
        {area && <path d={area} fill="url(#ga)" />}
        {line && <path d={line} fill="none" stroke="#468B85" strokeWidth="2.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
        {h && hover !== null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} stroke="#468B85" strokeOpacity="0.35" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-ink-400 tnum" aria-hidden>
        {data.map((d, i) => <span key={i} className={i % labelEvery ? 'invisible' : ''}>{d.label}</span>).filter((_, i) => i % labelEvery === 0)}
      </div>
      {h && hover !== null && (
        <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl bg-ink-900 px-3 py-2 text-xs text-white shadow-pop" style={{ left: `${data.length <= 1 ? 50 : (hover / (data.length - 1)) * 100}%` }}>
          <p className="text-ink-300">{h.label}</p>
          <p className="text-sm font-bold tnum">{valuePrefix}{num(h.value)}</p>
          {h.extra !== undefined && <p className="text-ink-300 tnum">{extraLabel}: {num(h.extra)}</p>}
        </div>
      )}
    </div>
  );
}
