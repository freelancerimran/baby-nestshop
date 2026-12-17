import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';

export async function GET(req: Request) {
  const u = await getUser();
  if (!u || !(can(u, 'orders.create') || can(u, 'shipments.manage') || can(u, 'stock.view'))) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  const q = (new URL(req.url).searchParams.get('q') || '').trim();
  const rows = await db.variant.findMany({
    where: {
      active: true, product: { status: { not: 'ARCHIVED' } },
      ...(q ? { OR: [{ product: { name: { contains: q, mode: 'insensitive' } } }, { name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }] } : {}),
    },
    include: { product: { select: { name: true, images: true, status: true } } },
    orderBy: [{ product: { name: 'asc' } }, { sortOrder: 'asc' }],
    take: 25,
  });
  return NextResponse.json({
    items: rows.map((v) => ({
      id: v.id, name: v.product.name, variant: v.name === 'Default' ? '' : v.name, sku: v.sku || '',
      price: v.price, cost: v.costPrice, stock: v.stock, image: v.images[0] || v.product.images[0] || '',
    })),
  });
}
