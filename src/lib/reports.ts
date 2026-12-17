import 'server-only';
import { db } from './db';
import { dayKey } from './dates';

export async function buildReport(from: Date, to: Date) {
  const orders = await db.order.findMany({
    where: { createdAt: { gte: from, lt: to } },
    include: { items: true },
    orderBy: { createdAt: 'asc' },
  });
  const valid = orders.filter((o) => o.status !== 'CANCELLED' && o.status !== 'RETURNED');

  let revenue = 0, netSales = 0, cogs = 0, shipping = 0, discounts = 0, units = 0;
  const daily = new Map<string, { date: string; revenue: number; profit: number; orders: number }>();
  const products = new Map<string, { name: string; qty: number; revenue: number; profit: number }>();
  const payment = new Map<string, { method: string; orders: number; amount: number }>();

  // pre-fill all days so charts have continuous x-axis
  for (let t = from.getTime(); t < to.getTime() && daily.size < 400; t += 86400000) {
    const k = dayKey(new Date(t));
    daily.set(k, { date: k, revenue: 0, profit: 0, orders: 0 });
  }

  for (const o of valid) {
    const itemCost = o.items.reduce((s, i) => s + i.unitCost * i.qty, 0);
    const net = o.subtotal - o.discount;
    revenue += o.total; netSales += net; cogs += itemCost; shipping += o.shippingFee; discounts += o.discount;
    units += o.items.reduce((s, i) => s + i.qty, 0);
    const k = dayKey(o.createdAt);
    const d = daily.get(k) ?? { date: k, revenue: 0, profit: 0, orders: 0 };
    d.revenue += o.total; d.profit += net - itemCost; d.orders += 1; daily.set(k, d);
    for (const i of o.items) {
      const p = products.get(i.name) ?? { name: i.name, qty: 0, revenue: 0, profit: 0 };
      p.qty += i.qty; p.revenue += i.qty * i.unitPrice; p.profit += i.qty * (i.unitPrice - i.unitCost); products.set(i.name, p);
    }
    const pm = payment.get(o.paymentMethod) ?? { method: o.paymentMethod, orders: 0, amount: 0 };
    pm.orders += 1; pm.amount += o.total; payment.set(o.paymentMethod, pm);
  }

  const statusCounts: Record<string, number> = {};
  for (const o of orders) statusCounts[o.status] = (statusCounts[o.status] ?? 0) + 1;
  const bySource = { STOREFRONT: 0, ADMIN: 0 } as Record<string, number>;
  for (const o of valid) bySource[o.source] += 1;

  const received = await db.shipment.findMany({ where: { status: 'RECEIVED', receivedAt: { gte: from, lt: to } }, include: { items: true } });
  const purchases = received.reduce((s, sh) => s + sh.items.reduce((t, i) => t + i.qty * i.unitCost, 0) + sh.shippingCost + sh.otherCost, 0);

  const grossProfit = netSales - cogs;
  const finished = (statusCounts.DELIVERED ?? 0) + (statusCounts.RETURNED ?? 0);
  return {
    totals: {
      orders: valid.length, allOrders: orders.length, revenue, netSales, cogs, grossProfit, shipping, discounts, units, purchases,
      aov: valid.length ? revenue / valid.length : 0,
      margin: netSales > 0 ? (grossProfit / netSales) * 100 : 0,
      deliveryRate: finished ? ((statusCounts.DELIVERED ?? 0) / finished) * 100 : 0,
    },
    daily: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)),
    statusCounts,
    bySource,
    payment: [...payment.values()].sort((a, b) => b.amount - a.amount),
    topProducts: [...products.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 10),
    orders,
  };
}
export type Report = Awaited<ReturnType<typeof buildReport>>;
