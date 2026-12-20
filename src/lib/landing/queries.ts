import 'server-only';
import type { LandingPageBundleTier, LandingPageReview, LandingPageSection, Prisma } from '@prisma/client';
import { db } from '../db';
import { getUser } from '../auth';
import { can } from '../permissions';
import { isSectionType, parseSectionConfig, type SectionType } from './sections';
import { buildTierItems, parseComboItems, wantedItems, type ComboProduct, type TierItem } from './combo';
import type { AnySection, LandingViewData, ReviewDTO, ReviewSource, TierDTO } from './types';

export const canManageLanding = (u: Parameters<typeof can>[0]) => can(u, 'landing.manage') || can(u, 'content.manage');

type ReviewRow = LandingPageReview;
type TierRow = LandingPageBundleTier;
type SectionRow = LandingPageSection;

export const toReviewDTO = (r: ReviewRow): ReviewDTO => ({
  id: r.id, reviewerName: r.reviewerName, rating: r.rating, title: r.title, comment: r.comment, source: r.source,
  avatarUrl: r.avatarUrl, screenshotUrls: r.screenshotUrls, verifiedLabel: r.verifiedLabel, isFeatured: r.isFeatured,
  shared: !r.landingPageId,
});

export const toTierDTO = (t: TierRow, items: TierItem[]): TierDTO => ({
  id: t.id, label: t.label, badgeText: t.badgeText, qty: t.qty, price: t.price, compareAtPrice: t.compareAtPrice,
  perUnitLabel: t.perUnitLabel, freeShipping: t.freeShipping, thumbnailUrl: t.thumbnailUrl, giftText: t.giftText, isDefault: t.isDefault,
  isCombo: parseComboItems(t.comboItems).length > 0, items,
});

/** Resolves every tier to its order lines (combo items or page variant × qty) with one product query. */
export async function tiersWithItems(tiers: TierRow[], lp: { productId: string | null; variantId: string | null }): Promise<TierDTO[]> {
  const wanted = tiers.map((t) => wantedItems(t, lp));
  const ids = [...new Set(wanted.flat().map((w) => w.productId))];
  const rows: ComboProduct[] = ids.length
    ? await db.product.findMany({
        where: { id: { in: ids } },
        select: { id: true, name: true, images: true, status: true, variants: { orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, price: true, stock: true, images: true, active: true } } },
      })
    : [];
  const byId = new Map(rows.map((p) => [p.id, p]));
  return tiers.map((t, i) => toTierDTO(t, buildTierItems(wanted[i], byId)));
}

export function toSection(s: SectionRow): AnySection | null {
  if (!isSectionType(s.type)) return null;
  const type: SectionType = s.type;
  return { id: s.id, type, order: s.order, enabled: s.enabled, config: parseSectionConfig(type, s.config) } as AnySection;
}

/** Reviews for a page: its own + (optionally) product-level shared ones. */
export function reviewWhere(lp: { id: string; productId: string | null }, includeProduct: boolean, source?: ReviewSource): Prisma.LandingPageReviewWhereInput {
  const or: Prisma.LandingPageReviewWhereInput[] = [{ landingPageId: lp.id }];
  if (includeProduct && lp.productId) or.push({ landingPageId: null, productId: lp.productId });
  return { OR: or, ...(source ? { source } : {}) };
}
export const REVIEW_ORDER: Prisma.LandingPageReviewOrderByWithRelationInput[] = [{ isFeatured: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }];

/**
 * Public loader. Draft pages are visible only with ?preview=<token> or to a signed-in landing manager.
 * Returns null when the visitor may not see it.
 */
export async function getLandingView(slug: string, previewToken?: string): Promise<LandingViewData | null> {
  const lp = await db.landingPage.findUnique({
    where: { slug },
    include: {
      product: { select: { id: true, name: true, images: true, status: true } },
      variant: { select: { id: true, price: true, comparePrice: true, stock: true, lowStockAt: true, active: true, images: true } },
      sections: { orderBy: { order: 'asc' } },
      tiers: { where: { active: true }, orderBy: { sortOrder: 'asc' } },
    },
  });
  if (!lp) return null;

  let preview = false;
  if (previewToken) {
    if (previewToken !== lp.previewToken) return lp.published ? getLandingView(slug) : null;
    preview = true;
  } else if (!lp.published) {
    const u = await getUser();
    if (!canManageLanding(u)) return null;
    preview = true;
  }

  const sections = lp.sections.filter((s) => s.enabled).map(toSection).filter((s): s is AnySection => !!s);
  const reviewsCfg = sections.find((s) => s.type === 'REVIEWS');
  const includeProduct = reviewsCfg?.type === 'REVIEWS' ? reviewsCfg.config.includeProductReviews : true;
  const pageSize = reviewsCfg?.type === 'REVIEWS' ? reviewsCfg.config.pageSize : 9;
  const where = reviewWhere(lp, includeProduct);

  const [items, agg, bySource] = await Promise.all([
    db.landingPageReview.findMany({ where, orderBy: REVIEW_ORDER, take: pageSize }),
    db.landingPageReview.aggregate({ where, _count: { _all: true }, _avg: { rating: true } }),
    db.landingPageReview.groupBy({ by: ['source'], where, _count: { _all: true } }),
  ]);

  const variantImages = lp.variant?.images ?? [];
  const productImages = lp.product?.images ?? [];
  return {
    id: lp.id,
    slug: lp.slug,
    title: lp.title,
    accent: /^#[0-9a-fA-F]{3,8}$/.test(lp.accentColor) ? lp.accentColor : '#0F3D5E',
    ctaLabel: lp.ctaLabel || 'Add to Cart',
    preview,
    previewToken: preview ? lp.previewToken : null,
    product: lp.product ? { id: lp.product.id, name: lp.product.name, images: [...variantImages, ...productImages.filter((i) => !variantImages.includes(i))] } : null,
    variant:
      lp.variant && lp.variant.active && lp.product?.status === 'ACTIVE'
        ? { id: lp.variant.id, price: lp.variant.price, comparePrice: lp.variant.comparePrice, stock: lp.variant.stock, lowStockAt: lp.variant.lowStockAt }
        : null,
    showStockBadge: lp.showStockBadge,
    tiers: await tiersWithItems(lp.tiers, lp),
    sections,
    reviews: {
      items: items.map(toReviewDTO),
      total: agg._count._all,
      average: Math.round((agg._avg.rating ?? 0) * 10) / 10,
      sources: bySource.map((b) => b.source),
    },
  };
}

export async function getLandingSeo(slug: string) {
  return db.landingPage.findUnique({
    where: { slug },
    select: { title: true, seoTitle: true, seoDescription: true, ogImageUrl: true, published: true, product: { select: { images: true, name: true } } },
  });
}
