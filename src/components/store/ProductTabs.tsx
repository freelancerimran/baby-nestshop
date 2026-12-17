'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { CardData } from '@/lib/catalog';
import { ProductGrid } from './ProductCard';

export function ProductTabs({ tabs }: { tabs: { key: string; label: string; items: CardData[] }[] }) {
  const visible = tabs.filter((t) => t.items.length);
  const [active, setActive] = useState(visible[0]?.key);
  if (!visible.length) return null;
  const cur = visible.find((t) => t.key === active) ?? visible[0];
  return (
    <section className="container-x py-10 sm:py-14">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div role="tablist" className="flex flex-wrap gap-2">
          {visible.map((t) => (
            <button key={t.key} role="tab" aria-selected={t.key === cur.key} onClick={() => setActive(t.key)} className={`chip ${t.key === cur.key ? 'chip-on' : ''}`}>{t.label}</button>
          ))}
        </div>
        <Link href="/shop" className="text-sm font-semibold text-brand-700 hover:underline">Show all →</Link>
      </div>
      <ProductGrid items={cur.items} />
    </section>
  );
}
