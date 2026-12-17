'use client';
import Link from 'next/link';
import type { CardData } from '@/lib/catalog';
import { discountPct, money } from '@/lib/utils';
import { useCart } from './cart';
import { useTrack } from './tracking';

const TINTS = ['#F6E7C4', '#DCEBE5', '#F4DFD9', '#E7E1F3'];

export function PremiumCard({ p, i = 0 }: { p: CardData; i?: number }) {
  const cart = useCart();
  const { track } = useTrack();
  const off = discountPct(p.price, p.comparePrice);
  const single = p.variantCount === 1;
  const out = p.stock <= 0;
  const add = () => {
    cart.add({
      variantId: p.variantId, productId: p.id, slug: p.slug, name: p.name, variant: p.variantName,
      price: p.price, comparePrice: p.comparePrice, image: p.image, stock: p.stock, brand: p.brand?.name,
    }, 1);
    track('AddToCart', { content_ids: [p.id], content_type: 'product', contents: [{ id: p.id, quantity: 1, item_price: p.price }], value: p.price, currency: 'BDT' });
  };
  return (
    <div className="group">
      <div className="relative aspect-[1/1.12] overflow-hidden rounded-[28px]" style={{ background: TINTS[i % TINTS.length] }}>
        <Link href={`/product/${p.slug}`} className="block h-full w-full" aria-label={p.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image || '/placeholder.svg'} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        </Link>
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col items-start gap-1.5">
          {off > 0 && <span className="rounded-2xl bg-white px-3 py-1 text-xs text-brand-800 tnum">-{off}%</span>}
          {out && <span className="rounded-2xl bg-ink-900 px-3 py-1 text-xs text-white">Sold out</span>}
        </div>
        {!out && (
          <div className="absolute inset-x-4 bottom-4 sm:translate-y-3 sm:opacity-0 sm:transition sm:duration-300 sm:group-hover:translate-y-0 sm:group-hover:opacity-100">
            {single ? (
              <button onClick={add} className="w-full rounded-full bg-white/95 py-3 text-sm text-ink-900 shadow-sm transition hover:bg-white">Add to Cart</button>
            ) : (
              <Link href={`/product/${p.slug}`} className="block w-full rounded-full bg-white/95 py-3 text-center text-sm text-ink-900 shadow-sm transition hover:bg-white">Select options</Link>
            )}
          </div>
        )}
      </div>
      <div className="px-1 pt-4">
        {p.brand && <div className="text-xs text-brand-600">{p.brand.name}</div>}
        <Link href={`/product/${p.slug}`} className="mt-1 line-clamp-2 block text-[17px] leading-snug text-ink-900 hover:text-brand-700">{p.name}</Link>
        <div className="mt-1.5 flex items-baseline gap-2.5 tnum">
          <span className="text-lg text-brand-800">{p.ranged && <span className="mr-1 text-xs text-ink-500">From</span>}{money(p.price)}</span>
          {p.comparePrice && p.comparePrice > p.price && <span className="text-sm text-ink-400 line-through">{money(p.comparePrice)}</span>}
        </div>
      </div>
    </div>
  );
}
