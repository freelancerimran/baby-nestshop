type Item = { qty: number; unitCost: number };

/** Allocates shipping + other costs across lines proportionally to purchase value (or qty if all costs are 0). */
export function landedCosts(items: Item[], extra: number) {
  const base = items.reduce((s, i) => s + i.qty * i.unitCost, 0);
  const qtyTotal = items.reduce((s, i) => s + i.qty, 0);
  return items.map((i) => {
    const share = base > 0 ? (i.qty * i.unitCost) / base : qtyTotal > 0 ? i.qty / qtyTotal : 0;
    const alloc = extra * share;
    return i.qty > 0 ? Math.round(i.unitCost + alloc / i.qty) : i.unitCost;
  });
}
