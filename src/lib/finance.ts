import 'server-only';
import { db } from './db';

import { landedCosts } from './finance-calc';

export async function shipmentsWithFinance() {
  const rows = await db.shipment.findMany({
    orderBy: { date: 'desc' },
    include: { items: { include: { variant: { include: { product: { select: { name: true } } } } } } },
  });
  return rows.map((s) => {
    const extra = s.shippingCost + s.otherCost;
    const landed = landedCosts(s.items, extra);
    const purchase = s.items.reduce((t, i) => t + i.qty * i.unitCost, 0);
    const totalCost = purchase + extra;
    const revenue = s.items.reduce((t, i) => t + i.qty * i.variant.price, 0);
    const profit = revenue - totalCost;
    return {
      ...s, extra, purchase, totalCost, revenue, profit,
      margin: revenue > 0 ? (profit / revenue) * 100 : 0,
      units: s.items.reduce((t, i) => t + i.qty, 0),
      landedUnit: landed,
    };
  });
}

export async function inventoryValue() {
  const v = await db.variant.findMany({ where: { active: true, product: { status: { not: 'ARCHIVED' } } }, select: { stock: true, costPrice: true, price: true } });
  return {
    units: v.reduce((s, x) => s + x.stock, 0),
    cost: v.reduce((s, x) => s + x.stock * x.costPrice, 0),
    retail: v.reduce((s, x) => s + x.stock * x.price, 0),
  };
}
export { landedCosts } from './finance-calc';
