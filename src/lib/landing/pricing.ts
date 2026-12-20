/** Pure pricing helpers shared by the landing UI (savings display) and createOrder (server truth). All amounts are integer BDT. */

export type TierPricing = { price: number; compareAtPrice: number | null };

/** listTotal = regular price of everything in the tier (Σ variant price × qty). */
export function tierSavings(t: TierPricing, listTotal: number, totalQty = 1) {
  const compare = t.compareAtPrice && t.compareAtPrice > t.price ? t.compareAtPrice : Math.max(t.price, listTotal);
  const savings = Math.max(0, compare - t.price);
  return {
    compare,
    savings,
    percent: compare > 0 ? Math.round((savings / compare) * 100) : 0,
    perUnit: Math.round(t.price / Math.max(1, totalQty)),
  };
}

/**
 * Splits a bundle price over its order lines.
 * - bundle ≤ regular total: every line keeps its regular unit price and the saving becomes `discount` (reports stay correct).
 * - bundle > regular total: unit prices are raised proportionally (rounded up), any rounding excess becomes `discount`.
 * Always: Σ unit×qty − discount === bundlePrice, discount ≥ 0, unit ≥ regular price.
 */
export function bundleOrderLines(lines: { price: number; qty: number }[], bundlePrice: number) {
  const qtys = lines.map((l) => Math.max(1, Math.floor(l.qty)));
  const list = lines.reduce((s, l, i) => s + Math.round(l.price) * qtys[i], 0);
  const totalQty = qtys.reduce((a, b) => a + b, 0);
  let units: number[];
  if (bundlePrice <= list) units = lines.map((l) => Math.round(l.price));
  else if (list > 0) units = lines.map((l) => Math.max(Math.round(l.price), Math.ceil((Math.round(l.price) * bundlePrice) / list)));
  else units = lines.map(() => Math.ceil(bundlePrice / Math.max(1, totalQty)));
  const gross = units.reduce((s, u, i) => s + u * qtys[i], 0);
  return { units, qtys, discount: gross - bundlePrice };
}
