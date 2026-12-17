import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

// Public: returns current price/stock for cart variants (no sensitive data).
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const ids: string[] = Array.isArray(b?.ids) ? b.ids.filter((x: unknown) => typeof x === 'string').slice(0, 60) : [];
  const rows = await db.variant.findMany({ where: { id: { in: ids } }, select: { id: true, price: true, comparePrice: true, stock: true, active: true, product: { select: { status: true } } } });
  const info: Record<string, unknown> = {};
  for (const r of rows) info[r.id] = { price: r.price, comparePrice: r.comparePrice, stock: r.stock, active: r.active && r.product.status === 'ACTIVE' };
  return NextResponse.json({ info });
}
