/**
 * Deterministic Meta event IDs. The SAME id is passed to browser `fbq('track', …, { eventID })`
 * and to server CAPI `event_id`, so Meta deduplicates the pair. Isomorphic (no server/client imports).
 */
const clean = (s: string) => String(s).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);

export const eventIds = {
  viewContent: (landingPageId: string, sessionKey: string) => `vc_${clean(landingPageId)}_${clean(sessionKey)}`,
  addToCart: (landingPageId: string, tierId: string, sessionKey: string) =>
    `atc_${clean(landingPageId)}_${clean(tierId)}_${clean(sessionKey)}`,
  initiateCheckout: (checkoutSessionId: string) => `ic_${clean(checkoutSessionId)}`,
  purchase: (orderId: string) => `po_${clean(orderId)}`,
} as const;

export type MetaContent = { id: string; quantity: number; item_price: number };

/** Standard Meta params + landing attribution as custom params (Meta ignores unknown keys for optimisation but keeps them for reporting). */
export type LandingEventParams = {
  currency: 'BDT';
  value: number;
  content_ids: string[];
  content_type: 'product';
  contents: MetaContent[];
  num_items: number;
  content_name?: string;
  landing_page_id?: string;
  tier_id?: string;
  tier_label?: string;
};

/**
 * Pixel/CAPI params for a tier. Multi-product combos send every product id; item_price is the bundle value split
 * proportionally to regular prices, so Σ(item_price × quantity) ≈ value.
 */
export function landingEventParams(p: {
  items: { id: string; qty: number; listPrice: number }[]; // product ids must match the catalog / ProductView events
  value: number; // bundle total in BDT
  name?: string;
  landingPageId?: string;
  tierId?: string;
  tierLabel?: string;
}): LandingEventParams {
  const value = Math.max(0, Math.round(p.value));
  const items = p.items.filter((i) => i.id).map((i) => ({ ...i, qty: Math.max(1, Math.floor(i.qty)) }));
  const list = items.reduce((s, i) => s + i.listPrice * i.qty, 0);
  const totalQty = items.reduce((s, i) => s + i.qty, 0) || 1;
  const contents: MetaContent[] = items.map((i) => ({
    id: i.id,
    quantity: i.qty,
    item_price: list > 0 ? Math.round((i.listPrice * value) / list) : Math.round(value / totalQty),
  }));
  return {
    currency: 'BDT',
    value,
    content_ids: [...new Set(items.map((i) => i.id))],
    content_type: 'product',
    contents,
    num_items: totalQty,
    ...(p.name ? { content_name: p.name } : {}),
    ...(p.landingPageId ? { landing_page_id: p.landingPageId } : {}),
    ...(p.tierId ? { tier_id: p.tierId } : {}),
    ...(p.tierLabel ? { tier_label: p.tierLabel } : {}),
  };
}
