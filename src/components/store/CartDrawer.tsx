'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Minus, Plus, ShoppingBag, Trash2, X, Lock } from 'lucide-react';
import { useCart } from './cart';
import { money } from '@/lib/utils';

export function CartDrawer({ freeOver = 0 }: { freeOver?: number }) {
  const { drawer, setDrawer, lines, setQty, remove, subtotal, count } = useCart();
  const pathname = usePathname();

  // close on route change, Escape, and lock page scroll while open
  useEffect(() => { setDrawer(false); }, [pathname, setDrawer]);
  useEffect(() => {
    if (!drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [drawer, setDrawer]);

  if (!drawer) return null;
  const left = freeOver > 0 ? Math.max(0, freeOver - subtotal) : 0;
  const pct = freeOver > 0 ? Math.min(100, Math.round((subtotal / freeOver) * 100)) : 0;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <div className="absolute inset-0 animate-fadeIn bg-ink-900/40 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[440px] animate-slideIn flex-col bg-white shadow-pop">
        <div className="flex items-center justify-between border-b border-ink-200/70 px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold"><ShoppingBag size={19} /> Your cart <span className="text-sm font-medium text-ink-500 tnum">({count})</span></h2>
          <button onClick={() => setDrawer(false)} className="btn btn-ghost btn-sm" aria-label="Close cart"><X size={18} /></button>
        </div>
        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="rounded-full bg-ink-100 p-5 text-ink-500"><ShoppingBag size={30} /></span>
            <p className="font-semibold">Your cart is empty</p>
            <Link href="/shop" onClick={() => setDrawer(false)} className="btn btn-primary">Start shopping</Link>
          </div>
        ) : (
          <>
            {freeOver > 0 && (
              <div className="border-b border-ink-100 bg-ink-50 px-5 py-3 text-xs">
                <p className="font-medium text-ink-700">{left > 0 ? <>Add <b className="tnum">{money(left)}</b> more for free delivery</> : <b className="text-sage-700">You unlocked free delivery 🎉</b>}</p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink-200"><div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${pct}%` }} /></div>
              </div>
            )}
            <ul className="flex-1 divide-y divide-ink-100 overflow-y-auto px-5">
              {lines.map((l) => (
                <li key={l.variantId} className="flex gap-3 py-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={l.image || '/placeholder.svg'} alt="" className="h-20 w-20 shrink-0 rounded-xl bg-ink-100 object-cover" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    {l.brand && <span className="mb-0.5 w-fit rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">{l.brand}</span>}
                    <Link href={`/product/${l.slug}`} onClick={() => setDrawer(false)} className="line-clamp-2 text-sm font-semibold leading-snug hover:text-brand-700">{l.name}</Link>
                    {l.variant && <span className="text-xs text-ink-500">{l.variant}</span>}
                    <div className="mt-auto flex items-center justify-between pt-2">
                      <div className="inline-flex items-center rounded-lg border border-ink-200">
                        <button aria-label="Decrease quantity" onClick={() => setQty(l.variantId, l.qty - 1)} className="p-1.5 hover:bg-ink-50"><Minus size={14} /></button>
                        <span className="w-7 text-center text-sm font-semibold tnum">{l.qty}</span>
                        <button aria-label="Increase quantity" disabled={l.qty >= l.stock} onClick={() => setQty(l.variantId, l.qty + 1)} className="p-1.5 hover:bg-ink-50 disabled:opacity-40"><Plus size={14} /></button>
                      </div>
                      <span className="text-sm font-bold tnum">{money(l.price * l.qty)}</span>
                    </div>
                  </div>
                  <button onClick={() => remove(l.variantId)} aria-label="Remove item" className="self-start p-1 text-ink-400 hover:text-red-600"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
            <div className="space-y-3 border-t border-ink-200/70 bg-white p-5">
              <div className="flex items-baseline justify-between"><span className="text-sm font-semibold text-ink-600">Subtotal</span><span className="text-xl font-bold tnum">{money(subtotal)}</span></div>
              <p className="text-xs text-ink-500">Delivery charge is calculated at checkout.</p>
              <Link href="/checkout" onClick={() => setDrawer(false)} className="btn btn-primary w-full py-3.5 text-base"><Lock size={16} /> Proceed to Checkout</Link>
              <button onClick={() => setDrawer(false)} className="btn btn-outline w-full">Continue shopping</button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
