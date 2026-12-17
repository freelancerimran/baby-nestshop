'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export type Slide = { id: string; title: string; subtitle: string; ctaLabel: string; ctaHref: string; imageUrl: string; bgColor: string };

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<number | null>(null);
  const n = slides.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [n, paused]);
  useEffect(() => { if (i >= n) setI(0); }, [n, i]);
  if (!n) return null;
  const go = (d: number) => setI((x) => (x + d + n) % n);

  return (
    <section aria-roledescription="carousel" aria-label="Featured" className="relative"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => { if (touch.current !== null) { const d = e.changedTouches[0].clientX - touch.current; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); touch.current = null; } }}>
      <div className="overflow-hidden rounded-3xl">
        <div className="flex transition-transform duration-700 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
          {slides.map((s, k) => (
            <div key={s.id} aria-hidden={k !== i} className="relative grid min-h-[300px] w-full shrink-0 grid-cols-1 items-center overflow-hidden md:min-h-[400px] md:grid-cols-2" style={{ background: s.bgColor || '#EEF3F2' }}>
              <div className="relative z-10 p-7 sm:p-10 md:p-14">
                <h2 className="font-display text-3xl font-semibold leading-[1.08] text-ink-900 sm:text-4xl lg:text-5xl">{s.title}</h2>
                {s.subtitle && <p className="mt-4 max-w-md text-base text-ink-700 sm:text-lg">{s.subtitle}</p>}
                {s.ctaLabel && s.ctaHref && (
                  <Link href={s.ctaHref} tabIndex={k === i ? 0 : -1} className="btn btn-primary btn-pill mt-7 px-6 py-3">{s.ctaLabel} →</Link>
                )}
              </div>
              <div className="relative hidden h-full min-h-[400px] md:block">
                {s.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <>
                    <div className="absolute right-10 top-10 h-64 w-64 rounded-full bg-white/50" />
                    <div className="absolute bottom-6 right-40 h-40 w-40 rounded-full bg-white/40" />
                    <div className="absolute bottom-16 right-8 h-24 w-24 rounded-full bg-brand-300/50" />
                  </>
                )}
              </div>
              {s.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={s.imageUrl} alt="" className="h-44 w-full object-cover md:hidden" />
              )}
            </div>
          ))}
        </div>
      </div>
      {n > 1 && (
        <>
          <button onClick={() => go(-1)} aria-label="Previous slide" className="absolute left-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2.5 shadow-card hover:bg-white sm:block"><ChevronLeft size={20} /></button>
          <button onClick={() => go(1)} aria-label="Next slide" className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-2.5 shadow-card hover:bg-white sm:block"><ChevronRight size={20} /></button>
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
            {slides.map((s, k) => (
              <button key={s.id} onClick={() => setI(k)} aria-label={`Go to slide ${k + 1}`} className={`h-2 rounded-full transition-all ${k === i ? 'w-7 bg-brand-600' : 'w-2 bg-ink-900/25'}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
