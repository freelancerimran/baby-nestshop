'use client';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import type { CardData } from '@/lib/catalog';
import { discountPct, money } from '@/lib/utils';
import { useCart } from './cart';
import { useTrack } from './tracking';

export function ProductCard({ p }: { p: CardData }) {
  const cart = useCart();
  const { track } = useTrack();
  const off = discountPct(p.price, p.comparePrice);
  const single = p.variantCount === 1;
  const qty = single ? cart.qtyOf(p.variantId) : 0;
  const out = p.stock <= 0;

  const line = {
    variantId: p.variantId, productId: p.id, slug: p.slug, name: p.name, variant: p.variantName,
    price: p.price, comparePrice: p.comparePrice, image: p.image, stock: p.stock, brand: p.brand?.name,
  };
  const add = () => {
    cart.add(line, 1);
    track('AddToCart', { content_ids: [p.id], content_type: 'product', contents: [{ id: p.id, quantity: 1, item_price: p.price }], value: p.price, currency: 'BDT' });
  };

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-ink-200/70 bg-white transition hover:border-ink-300 hover:shadow-card">
      <Link href={`/product/${p.slug}`} className="relative block aspect-square overflow-hidden bg-ink-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.image || '/placeholder.svg'} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {off > 0 && <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white tnum">-{off}%</span>}
          {out && <span className="rounded-full bg-ink-900 px-2 py-0.5 text-[11px] font-bold text-white">Sold out</span>}
        </div>
        {p.brand && (
          <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded-full bg-white/95 py-1 pl-1 pr-2.5 text-[11px] font-semibold text-ink-700 shadow-sm">
            {p.brand.logoUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.brand.logoUrl} alt="" className="h-4 w-4 rounded-full object-cover" />}
            {p.brand.name}
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <Link href={`/product/${p.slug}`} className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ink-900 hover:text-brand-700">{p.name}</Link>
        <div className="flex flex-wrap items-baseline gap-x-2 tnum">
          <span className="text-base font-bold text-ink-900">{p.ranged && <span className="mr-1 text-xs font-medium text-ink-500">From</span>}{money(p.price)}</span>
          {p.comparePrice && p.comparePrice > p.price && <span className="text-xs text-ink-400 line-through">{money(p.comparePrice)}</span>}
        </div>
        <div className="mt-auto pt-1">
          {out ? (
            <button disabled className="btn btn-outline w-full">Out of stock</button>
          ) : !single ? (
            <Link href={`/product/${p.slug}`} className="btn btn-soft w-full">Select options</Link>
          ) : qty > 0 ? (
            <div className="flex items-center justify-between rounded-xl bg-brand-600 p-1 text-white">
              <button aria-label="Decrease quantity" onClick={() => cart.setQty(p.variantId, qty - 1)} className="rounded-lg p-2 hover:bg-white/15"><Minus size={16} /></button>
              <span className="text-sm font-bold tnum">{qty}</span>
              <button aria-label="Increase quantity" disabled={qty >= p.stock} onClick={() => cart.setQty(p.variantId, qty + 1)} className="rounded-lg p-2 hover:bg-white/15 disabled:opacity-40"><Plus size={16} /></button>
            </div>
          ) : (
            <button onClick={add} className="btn btn-soft w-full"><Plus size={16} /> Add to Cart</button>
          )}
        </div>
      </div>
    </div>
  );
}

export const ProductGrid = ({ items }: { items: CardData[] }) => (
  <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
    {items.map((p) => <ProductCard key={p.id} p={p} />)}
  </div>
);
export { ShoppingBag };
