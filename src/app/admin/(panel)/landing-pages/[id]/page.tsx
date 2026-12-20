import { notFound, redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { canManageLanding, reviewWhere, REVIEW_ORDER, tiersWithItems, toReviewDTO, toSection } from '@/lib/landing/queries';
import { parseComboItems } from '@/lib/landing/combo';
import type { AdminLandingData, AnySection } from '@/lib/landing/types';
import { LandingBuilder } from '@/components/admin/landing/LandingBuilder';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Landing page builder' };

export default async function LandingBuilderPage({ params }: { params: { id: string } }) {
  const u = await requireUser();
  if (!canManageLanding(u)) redirect('/admin?denied=1');
  const lp = await db.landingPage.findUnique({
    where: { id: params.id },
    include: { sections: { orderBy: { order: 'asc' } }, tiers: { orderBy: { sortOrder: 'asc' } }, _count: { select: { orders: true } } },
  });
  if (!lp) notFound();
  const [reviews, products, tierDTOs] = await Promise.all([
    db.landingPageReview.findMany({ where: reviewWhere(lp, true), orderBy: REVIEW_ORDER }),
    db.product.findMany({
      where: { OR: [{ status: { not: 'ARCHIVED' } }, ...(lp.productId ? [{ id: lp.productId }] : [])] },
      orderBy: { name: 'asc' }, take: 1000,
      select: { id: true, name: true, images: true, status: true, variants: { where: { active: true }, orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, price: true, comparePrice: true, stock: true, images: true } } },
    }),
    tiersWithItems(lp.tiers, lp),
  ]);
  const d: AdminLandingData = {
    id: lp.id, slug: lp.slug, title: lp.title, published: lp.published, previewToken: lp.previewToken,
    productId: lp.productId, variantId: lp.variantId, accentColor: lp.accentColor, ctaLabel: lp.ctaLabel, showStockBadge: lp.showStockBadge,
    seoTitle: lp.seoTitle, seoDescription: lp.seoDescription, ogImageUrl: lp.ogImageUrl,
    sections: lp.sections.map(toSection).filter((s): s is AnySection => !!s),
    tiers: lp.tiers.map((t, i) => ({ ...tierDTOs[i], active: t.active, comboItems: parseComboItems(t.comboItems) })),
    reviews: reviews.map(toReviewDTO),
    products,
    orders: lp._count.orders,
  };
  return <LandingBuilder d={d} />;
}
