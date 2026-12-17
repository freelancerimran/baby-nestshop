import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from './db';

export const productInclude = {
  variants: { where: { active: true }, orderBy: { sortOrder: 'asc' } },
  brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
  category: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.ProductInclude;

export type ProductFull = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export type CardData = {
  id: string; slug: string; name: string; image: string;
  price: number; comparePrice: number | null; ranged: boolean;
  variantCount: number; variantId: string; variantName: string; stock: number;
  brand: { name: string; logoUrl: string; slug: string } | null;
};

export function toCard(p: ProductFull): CardData {
  const vs = p.variants.length ? p.variants : [];
  const first = vs.find((v) => v.stock > 0) ?? vs[0];
  const prices = vs.map((v) => v.price);
  const min = prices.length ? Math.min(...prices) : 0;
  const cheapest = vs.find((v) => v.price === min) ?? first;
  return {
    id: p.id, slug: p.slug, name: p.name,
    image: p.images[0] || first?.images[0] || '',
    price: min, comparePrice: cheapest?.comparePrice ?? null,
    ranged: prices.length > 1 && Math.max(...prices) !== min,
    variantCount: vs.length, variantId: first?.id ?? '', variantName: first && first.name !== 'Default' ? first.name : '',
    stock: vs.reduce((s, v) => s + v.stock, 0),
    brand: p.brand ? { name: p.brand.name, logoUrl: p.brand.logoUrl, slug: p.brand.slug } : null,
  };
}

export const activeWhere: Prisma.ProductWhereInput = { status: 'ACTIVE', variants: { some: { active: true } } };

export async function topSellingIds(days: number | null, take = 12) {
  const since = days ? new Date(Date.now() - days * 86400000) : undefined;
  const rows = await db.orderItem.groupBy({
    by: ['productId'],
    where: { productId: { not: null }, order: { status: { notIn: ['CANCELLED', 'RETURNED'] }, ...(since ? { createdAt: { gte: since } } : {}) } },
    _sum: { qty: true },
    orderBy: { _sum: { qty: 'desc' } },
    take,
  });
  return rows.map((r) => r.productId!).filter(Boolean);
}

export async function productsByIds(ids: string[]) {
  if (!ids.length) return [];
  const rows = await db.product.findMany({ where: { id: { in: ids }, ...activeWhere }, include: productInclude });
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean) as ProductFull[];
}
