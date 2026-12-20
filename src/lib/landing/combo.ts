import { z } from 'zod';

/**
 * Multi-product combos. A tier with comboItems = [{productId, variantId?, qty}] sells several products for one price;
 * a tier without comboItems is the classic "LandingPage variant × qty". Both resolve to the same TierItem[] list,
 * which drives the cards, stock checks, order lines and Pixel/CAPI contents. Pure + isomorphic.
 */

export const comboItemSchema = z.object({
  productId: z.string().trim().min(1).max(40),
  variantId: z.string().trim().max(40).nullable().optional(), // empty = first active variant
  qty: z.coerce.number().int().min(1).max(50),
});
export const comboItemsSchema = z.array(comboItemSchema).max(10);
export type ComboItem = z.output<typeof comboItemSchema>;

/** Lenient read of the JSON column (bad rows → []). */
export function parseComboItems(raw: unknown): ComboItem[] {
  const r = comboItemsSchema.safeParse(raw ?? []);
  return r.success ? r.data : [];
}

export type ComboProduct = {
  id: string; name: string; images: string[]; status?: string;
  variants: { id: string; name: string; price: number; stock: number; images: string[]; active?: boolean }[]; // sorted by sortOrder
};

export type TierItem = {
  productId: string; variantId: string; name: string; variantName: string; image: string;
  qty: number; price: number; stock: number; available: boolean;
};

export function pickVariant(p: ComboProduct, variantId?: string | null) {
  const ok = (v: ComboProduct['variants'][number]) => v.active !== false;
  return (variantId ? p.variants.find((v) => v.id === variantId && ok(v)) : undefined) ?? (variantId ? undefined : p.variants.find(ok));
}

/** Wanted lines for a tier: combo items, or the page's own product/variant × qty. */
export function wantedItems(t: { qty: number; comboItems: unknown }, lp: { productId: string | null; variantId: string | null }): ComboItem[] {
  const combo = parseComboItems(t.comboItems);
  if (combo.length) return combo;
  return lp.productId ? [{ productId: lp.productId, variantId: lp.variantId, qty: Math.max(1, t.qty) }] : [];
}

export function buildTierItems(wanted: ComboItem[], products: Map<string, ComboProduct>): TierItem[] {
  return wanted.map((w) => {
    const p = products.get(w.productId);
    const v = p ? pickVariant(p, w.variantId) : undefined;
    return {
      productId: w.productId,
      variantId: v?.id ?? '',
      name: p?.name ?? 'Unavailable product',
      variantName: v && v.name !== 'Default' ? v.name : '',
      image: v?.images[0] || p?.images[0] || '',
      qty: w.qty,
      price: v?.price ?? 0,
      stock: v?.stock ?? 0,
      available: !!p && !!v && (p.status === undefined || p.status === 'ACTIVE'),
    };
  });
}

/** Sum of regular prices – the default strikethrough and the basis for savings. */
export const itemsListTotal = (items: TierItem[]) => items.reduce((s, i) => s + i.price * i.qty, 0);

/** How many complete bundles stock allows (same variant used twice is counted together). */
export function bundlesInStock(items: TierItem[]) {
  if (!items.length) return 0;
  const need = new Map<string, { qty: number; stock: number }>();
  for (const i of items) {
    if (!i.available || !i.variantId) return 0;
    const n = need.get(i.variantId);
    need.set(i.variantId, { qty: (n?.qty ?? 0) + i.qty, stock: i.stock });
  }
  return Math.min(...[...need.values()].map((n) => Math.floor(n.stock / n.qty)));
}

/** Pixel/CAPI contents for a tier. */
export const trackItems = (items: TierItem[]) => items.map((i) => ({ id: i.productId, qty: i.qty, listPrice: i.price }));
