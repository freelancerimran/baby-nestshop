'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type CartLine = {
  variantId: string; productId: string; slug: string; name: string; variant: string;
  price: number; comparePrice: number | null; image: string; qty: number; stock: number; brand?: string;
};
type Ctx = {
  lines: CartLine[]; count: number; subtotal: number; ready: boolean; drawer: boolean;
  setDrawer: (v: boolean) => void;
  add: (l: Omit<CartLine, 'qty'>, qty?: number, opts?: { open?: boolean }) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  qtyOf: (variantId: string) => number;
  sync: (info: Record<string, { price: number; comparePrice: number | null; stock: number; active: boolean }>) => void;
};
const CartCtx = createContext<Ctx | null>(null);
const KEY = 'bn_cart_v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [drawer, setDrawer] = useState(false);

  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setLines(JSON.parse(raw)); } catch { /* ignore */ }
    setReady(true);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { try { setLines(JSON.parse(e.newValue || '[]')); } catch { /* ignore */ } } };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => { if (ready) { try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch { /* ignore */ } } }, [lines, ready]);

  const add = useCallback((l: Omit<CartLine, 'qty'>, qty = 1, opts?: { open?: boolean }) => {
    setLines((cur) => {
      const i = cur.findIndex((x) => x.variantId === l.variantId);
      if (i >= 0) { const next = [...cur]; next[i] = { ...next[i], ...l, qty: Math.min(next[i].qty + qty, Math.max(l.stock, 1)) }; return next; }
      return [...cur, { ...l, qty: Math.min(qty, Math.max(l.stock, 1)) }];
    });
    // Adding an item opens the slide-over cart so the customer can check out immediately.
    if (opts?.open !== false) setDrawer(true);
  }, []);
  const setQty = useCallback((id: string, qty: number) => {
    setLines((cur) => cur.flatMap((x) => (x.variantId !== id ? [x] : qty <= 0 ? [] : [{ ...x, qty: Math.min(qty, Math.max(x.stock, 1)) }])));
  }, []);
  const remove = useCallback((id: string) => setLines((cur) => cur.filter((x) => x.variantId !== id)), []);
  const clear = useCallback(() => setLines([]), []);
  // Refresh prices/stock from the server so the customer always sees what they will really be charged.
  const sync = useCallback((info: Record<string, { price: number; comparePrice: number | null; stock: number; active: boolean }>) => {
    setLines((cur) => cur.flatMap((l) => {
      const i = info[l.variantId];
      if (!i || !i.active || i.stock <= 0) return [];
      return [{ ...l, price: i.price, comparePrice: i.comparePrice, stock: i.stock, qty: Math.min(l.qty, i.stock) }];
    }));
  }, []);

  const value = useMemo<Ctx>(() => ({
    lines, ready, drawer, setDrawer, add, setQty, remove, clear, sync,
    count: lines.reduce((s, l) => s + l.qty, 0),
    subtotal: lines.reduce((s, l) => s + l.qty * l.price, 0),
    qtyOf: (id: string) => lines.find((l) => l.variantId === id)?.qty ?? 0,
  }), [lines, ready, drawer, add, setQty, remove, clear, sync]);
  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export function useCart() {
  const c = useContext(CartCtx);
  if (!c) throw new Error('useCart must be used inside <CartProvider>');
  return c;
}
