'use client';
import { ShoppingBag } from 'lucide-react';
import { useCart } from './cart';

export function CartButton() {
  const { count, setDrawer } = useCart();
  return (
    <button onClick={() => setDrawer(true)} aria-label={`Open cart, ${count} items`} className="relative rounded-full bg-brand-50 p-2.5 text-brand-700 transition hover:bg-brand-100">
      <ShoppingBag size={20} />
      {count > 0 && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1 text-[11px] font-bold text-white tnum">{count}</span>}
    </button>
  );
}
