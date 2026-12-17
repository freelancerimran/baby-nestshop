'use client';
import { useState } from 'react';
import type { CardData } from '@/lib/catalog';
import { PremiumCard } from './PremiumCard';

export function PremiumTabs({ title, tabs }: { title: string; tabs: { key: string; label: string; items: CardData[] }[] }) {
  const [k, setK] = useState(tabs[0]?.key);
  const cur = tabs.find((t) => t.key === k) || tabs[0];
  if (!cur) return null;
  return (
    <section id="best" className="container-x pt-20 sm:pt-24">
      <div className="mb-9 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl leading-tight sm:text-5xl">{title}</h2>
        <div className="flex flex-wrap gap-x-7">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => setK(t.key)} className={`min-h-[44px] border-b-2 py-2 text-[15px] transition ${t.key === cur.key ? 'border-ink-900 text-ink-900' : 'border-transparent text-ink-400 hover:text-ink-700'}`}>{t.label}</button>
          ))}
        </div>
      </div>
      <div key={cur.key} className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-7 md:grid-cols-3 lg:grid-cols-4">
        {cur.items.slice(0, 8).map((p, i) => (
          <div key={p.id} className="animate-riseIn" style={{ animationDelay: `${i * 40}ms`, animationFillMode: 'both' }}><PremiumCard p={p} i={i} /></div>
        ))}
      </div>
    </section>
  );
}
