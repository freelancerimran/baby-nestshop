'use client';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCart } from '@/components/store/cart';
import { money } from '@/lib/utils';

export default function CartPage() {
  const { lines, setQty, remove, subtotal, ready } = useCart();
  if (!ready) return <div className="container-x py-20 text-center text-ink-500">Loading your cart…</div>;
  if (!lines.length) {
    return (
      <div className="container-x py-20 text-center">
        <h1 className="font-display text-3xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-ink-500">Add something lovely for your little one.</p>
        <Link href="/shop" className="btn btn-primary mt-6">Continue shopping</Link>
      </div>
    );
  }
  return (
    <div className="container-x py-8 sm:py-12">
      <h1 className="mb-6 font-display text-3xl font-semibold">Shopping cart</h1>
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <ul className="card divide-y divide-ink-100">
          {lines.map((l) => (
            <li key={l.variantId} className="flex gap-4 p-4 sm:p-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.image || '/placeholder.svg'} alt="" className="h-24 w-24 shrink-0 rounded-xl bg-brand-50 object-cover" />
              <div className="flex min-w-0 flex-1 flex-col">
                <Link href={`/product/${l.slug}`} className="font-semibold hover:text-brand-700">{l.name}</Link>
                {l.variant && <span className="text-sm text-ink-500">{l.variant}</span>}
                <span className="mt-1 text-sm tnum text-ink-600">{money(l.price)}</span>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="inline-flex items-center rounded-xl border border-ink-200">
                    <button aria-label="Decrease" onClick={() => setQty(l.variantId, l.qty - 1)} className="p-2.5"><Minus size={15} /></button>
                    <span className="w-9 text-center font-semibold tnum">{l.qty}</span>
                    <button aria-label="Increase" disabled={l.qty >= l.stock} onClick={() => setQty(l.variantId, l.qty + 1)} className="p-2.5 disabled:opacity-40"><Plus size={15} /></button>
                  </div>
                  <span className="font-bold tnum">{money(l.price * l.qty)}</span>
                </div>
              </div>
              <button onClick={() => remove(l.variantId)} aria-label="Remove" className="self-start p-1 text-ink-400 hover:text-red-600"><Trash2 size={18} /></button>
            </li>
          ))}
        </ul>
        <aside className="card h-fit space-y-4 p-6">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <div className="flex justify-between text-sm"><span className="text-ink-600">Subtotal</span><span className="font-semibold tnum">{money(subtotal)}</span></div>
          <p className="text-xs text-ink-500">Delivery charge is added at checkout based on your district.</p>
          <Link href="/checkout" className="btn btn-primary w-full py-3">Proceed to checkout</Link>
          <Link href="/shop" className="btn btn-ghost w-full">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
