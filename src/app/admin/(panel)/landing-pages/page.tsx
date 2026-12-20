import { redirect } from 'next/navigation';
import type { Prisma } from '@prisma/client';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { canManageLanding } from '@/lib/landing/queries';
import { PageHead } from '@/components/admin/ui';
import { LandingList, type LandingRow } from '@/components/admin/landing/LandingList';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Landing pages' };

export default async function LandingPagesAdmin({ searchParams }: { searchParams: { q?: string; product?: string } }) {
  const u = await requireUser();
  if (!canManageLanding(u)) redirect('/admin?denied=1');
  const q = (searchParams.q || '').trim().slice(0, 80);
  const where: Prisma.LandingPageWhereInput = q
    ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }, { product: { name: { contains: q, mode: 'insensitive' } } }] }
    : {};
  const [pages, products] = await Promise.all([
    db.landingPage.findMany({
      where, orderBy: { updatedAt: 'desc' }, take: 200,
      include: { product: { select: { name: true } }, _count: { select: { orders: true, tiers: true } } },
    }),
    db.product.findMany({ where: { status: { not: 'ARCHIVED' } }, orderBy: { name: 'asc' }, select: { id: true, name: true }, take: 1000 }),
  ]);
  const rows: LandingRow[] = pages.map((p) => ({
    id: p.id, title: p.title, slug: p.slug, published: p.published, previewToken: p.previewToken,
    product: p.product?.name ?? null, orders: p._count.orders, tiers: p._count.tiers, updatedAt: p.updatedAt.toISOString(),
  }));
  return (
    <>
      <PageHead title="Landing pages" sub="Campaign pages for Meta ads: combos, reviews, FAQ, guarantee – shown with your normal header and footer." />
      <LandingList rows={rows} products={products} q={q} prefillProductId={searchParams.product && products.some((p) => p.id === searchParams.product) ? searchParams.product : ''} />
    </>
  );
}
