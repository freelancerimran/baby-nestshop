'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { slugify } from '@/lib/utils';
import { canManageLanding, reviewWhere, REVIEW_ORDER } from '@/lib/landing/queries';
import { isSectionType, validateSectionConfig, defaultSectionConfig, type SectionType } from '@/lib/landing/sections';
import { exampleSections, exampleTiers } from '@/lib/landing/defaults';
import { REVIEW_SOURCES, type ActionResult } from '@/lib/landing/types';
import { comboItemsSchema, parseComboItems, pickVariant } from '@/lib/landing/combo';

// ── helpers (not exported: 'use server' files export only async functions) ──

async function guard() {
  const u = await getUser();
  if (!u) throw new Error('Please sign in again.');
  if (!canManageLanding(u)) throw new Error('You do not have permission to manage landing pages.');
  return u;
}

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    await guard();
    return { ok: true, data: await fn() };
  } catch (e) {
    const msg = (e as Error).message || 'Something went wrong.';
    return { ok: false, error: /Unique constraint/i.test(msg) ? 'That slug is already used by another landing page.' : msg };
  }
}

function refresh(lpId?: string, slug?: string) {
  revalidatePath('/admin/landing-pages');
  if (lpId) revalidatePath(`/admin/landing-pages/${lpId}`);
  if (slug) revalidatePath(`/lp/${slug}`);
}

async function uniqueSlug(base: string, exceptId?: string) {
  const root = slugify(base).slice(0, 60) || 'offer';
  for (let i = 0; i < 50; i++) {
    const s = i ? `${root}-${i + 1}` : root;
    const hit = await db.landingPage.findUnique({ where: { slug: s }, select: { id: true } });
    if (!hit || hit.id === exceptId) return s;
  }
  return `${root}-${Date.now().toString(36)}`;
}

const id = z.string().trim().min(1).max(40);
const money = z.coerce.number().int().min(0).max(10_000_000);
const hex = z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/, 'Use a hex colour like #0F3D5E');

// ── pages ──

const createSchema = z.object({ title: z.string().trim().min(2).max(120), productId: z.string().trim().max(40).optional() });

export async function createLandingPage(input: z.input<typeof createSchema>) {
  return run(async () => {
    const b = createSchema.parse(input);
    const product = b.productId
      ? await db.product.findUnique({ where: { id: b.productId }, include: { variants: { where: { active: true }, orderBy: { sortOrder: 'asc' } } } })
      : null;
    if (b.productId && !product) throw new Error('Product not found.');
    const variant = product?.variants[0] ?? null;
    const image = variant?.images[0] || product?.images[0] || '';
    const lp = await db.landingPage.create({
      data: {
        title: b.title,
        slug: await uniqueSlug(b.title),
        productId: product?.id ?? null,
        variantId: variant?.id ?? null,
        seoTitle: b.title,
        seoDescription: product?.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160) ?? '',
        ogImageUrl: image,
        sections: { create: exampleSections(product?.name ?? b.title).map((s, i) => ({ type: s.type, order: i, config: s.config as Prisma.InputJsonValue })) },
        ...(variant ? { tiers: { create: exampleTiers(variant.price, variant.comparePrice, image) } } : {}),
      },
    });
    refresh(lp.id);
    return { id: lp.id };
  });
}

const metaSchema = z.object({
  title: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80),
  productId: z.string().trim().max(40).nullable(),
  variantId: z.string().trim().max(40).nullable(),
  accentColor: hex,
  ctaLabel: z.string().trim().min(1).max(40),
  showStockBadge: z.boolean(),
  seoTitle: z.string().trim().max(120),
  seoDescription: z.string().trim().max(300),
  ogImageUrl: z.string().trim().max(1000),
});
export type LandingMetaInput = z.input<typeof metaSchema>;

export async function updateLandingPage(lpId: string, input: LandingMetaInput) {
  return run(async () => {
    const b = metaSchema.parse(input);
    const slug = slugify(b.slug).slice(0, 80);
    let variantId = b.variantId;
    if (b.productId) {
      const v = variantId ? await db.variant.findFirst({ where: { id: variantId, productId: b.productId }, select: { id: true } }) : null;
      if (!v) {
        const first = await db.variant.findFirst({ where: { productId: b.productId, active: true }, orderBy: { sortOrder: 'asc' }, select: { id: true } });
        variantId = first?.id ?? null;
      }
    } else variantId = null;
    const before = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, select: { slug: true } });
    const lp = await db.landingPage.update({ where: { id: lpId }, data: { ...b, slug, variantId } });
    refresh(lp.id, lp.slug);
    if (before && before.slug !== lp.slug) revalidatePath(`/lp/${before.slug}`);
    return { slug: lp.slug };
  });
}

export async function setLandingPublished(lpId: string, published: boolean) {
  return run(async () => {
    const lp = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, include: { tiers: { where: { active: true }, select: { id: true, comboItems: true } } } });
    if (!lp) throw new Error('Landing page not found.');
    if (published) {
      if (!lp.tiers.length) throw new Error('Add at least one active offer before publishing.');
      const needsVariant = lp.tiers.some((t) => !parseComboItems(t.comboItems).length);
      if (needsVariant && !lp.variantId) throw new Error('Single-product offers need a linked product (Page & SEO) before publishing.');
    }
    await db.landingPage.update({ where: { id: lp.id }, data: { published } });
    refresh(lp.id, lp.slug);
    return { published };
  });
}

export async function regeneratePreviewToken(lpId: string) {
  return run(async () => {
    const token = `pv${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
    const lp = await db.landingPage.update({ where: { id: id.parse(lpId) }, data: { previewToken: token } });
    refresh(lp.id);
    return { token };
  });
}

/** Clones layout + tiers + page-own reviews into a new DRAFT (new id, slug and preview token, so tracking ids stay unique). */
export async function duplicateLandingPage(lpId: string) {
  return run(async () => {
    const src = await db.landingPage.findUnique({
      where: { id: id.parse(lpId) },
      include: { sections: true, tiers: true, reviews: true },
    });
    if (!src) throw new Error('Landing page not found.');
    const copy = await db.landingPage.create({
      data: {
        title: `${src.title} (copy)`,
        slug: await uniqueSlug(`${src.slug}-copy`),
        productId: src.productId, variantId: src.variantId, published: false,
        accentColor: src.accentColor, ctaLabel: src.ctaLabel, showStockBadge: src.showStockBadge,
        seoTitle: src.seoTitle, seoDescription: src.seoDescription, ogImageUrl: src.ogImageUrl,
        sections: { create: src.sections.map((s) => ({ type: s.type, order: s.order, enabled: s.enabled, config: (s.config ?? {}) as Prisma.InputJsonValue })) },
        tiers: {
          create: src.tiers.map((t) => ({
            label: t.label, badgeText: t.badgeText, qty: t.qty, price: t.price, compareAtPrice: t.compareAtPrice, perUnitLabel: t.perUnitLabel,
            freeShipping: t.freeShipping, thumbnailUrl: t.thumbnailUrl, giftText: t.giftText, isDefault: t.isDefault, active: t.active, sortOrder: t.sortOrder,
            comboItems: (t.comboItems ?? []) as Prisma.InputJsonValue,
          })),
        },
        reviews: {
          create: src.reviews.map((r) => ({
            productId: r.productId, reviewerName: r.reviewerName, rating: r.rating, title: r.title, comment: r.comment, source: r.source,
            avatarUrl: r.avatarUrl, screenshotUrls: r.screenshotUrls, verifiedLabel: r.verifiedLabel, isFeatured: r.isFeatured, sortOrder: r.sortOrder,
          })),
        },
      },
    });
    refresh(copy.id);
    return { id: copy.id };
  });
}

export async function deleteLandingPage(lpId: string) {
  return run(async () => {
    const lp = await db.landingPage.delete({ where: { id: id.parse(lpId) } }); // sections/tiers/own reviews cascade; orders keep their rows (SetNull)
    refresh(undefined, lp.slug);
    return null;
  });
}

// ── sections ──

export async function addLandingSection(lpId: string, type: string) {
  return run(async () => {
    if (!isSectionType(type)) throw new Error('Unknown section type.');
    const last = await db.landingPageSection.findFirst({ where: { landingPageId: id.parse(lpId) }, orderBy: { order: 'desc' }, select: { order: true } });
    const s = await db.landingPageSection.create({
      data: { landingPageId: lpId, type, order: (last?.order ?? -1) + 1, config: defaultSectionConfig(type as SectionType) as Prisma.InputJsonValue },
      include: { landingPage: { select: { slug: true } } },
    });
    refresh(lpId, s.landingPage.slug);
    return { id: s.id };
  });
}

export async function saveLandingSection(sectionId: string, config: unknown) {
  return run(async () => {
    const s = await db.landingPageSection.findUnique({ where: { id: id.parse(sectionId) }, include: { landingPage: { select: { slug: true } } } });
    if (!s || !isSectionType(s.type)) throw new Error('Section not found.');
    const clean = validateSectionConfig(s.type, config);
    await db.landingPageSection.update({ where: { id: s.id }, data: { config: clean as Prisma.InputJsonValue } });
    refresh(s.landingPageId, s.landingPage.slug);
    return null;
  });
}

export async function toggleLandingSection(sectionId: string, enabled: boolean) {
  return run(async () => {
    const s = await db.landingPageSection.update({ where: { id: id.parse(sectionId) }, data: { enabled }, include: { landingPage: { select: { slug: true } } } });
    refresh(s.landingPageId, s.landingPage.slug);
    return null;
  });
}

export async function moveLandingSection(sectionId: string, dir: -1 | 1) {
  return run(async () => {
    const s = await db.landingPageSection.findUnique({ where: { id: id.parse(sectionId) }, include: { landingPage: { select: { slug: true } } } });
    if (!s) throw new Error('Section not found.');
    const all = await db.landingPageSection.findMany({ where: { landingPageId: s.landingPageId }, orderBy: { order: 'asc' }, select: { id: true } });
    const i = all.findIndex((x) => x.id === s.id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return null;
    [all[i], all[j]] = [all[j], all[i]];
    await db.$transaction(all.map((x, k) => db.landingPageSection.update({ where: { id: x.id }, data: { order: k } })));
    refresh(s.landingPageId, s.landingPage.slug);
    return null;
  });
}

export async function deleteLandingSection(sectionId: string) {
  return run(async () => {
    const s = await db.landingPageSection.delete({ where: { id: id.parse(sectionId) }, include: { landingPage: { select: { slug: true } } } });
    refresh(s.landingPageId, s.landingPage.slug);
    return null;
  });
}

// ── bundle tiers ──

const tierSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    badgeText: z.string().trim().max(40).default(''),
    qty: z.coerce.number().int().min(1).max(50),
    price: money,
    compareAtPrice: money.nullable().default(null),
    perUnitLabel: z.string().trim().max(60).default(''),
    freeShipping: z.boolean().default(false),
    thumbnailUrl: z.string().trim().max(1000).default(''),
    giftText: z.string().trim().max(80).default(''),
    isDefault: z.boolean().default(false),
    active: z.boolean().default(true),
    comboItems: comboItemsSchema.default([]), // empty = single product (page variant × qty)
  })
  .refine((t) => t.price > 0, { message: 'Price must be more than 0', path: ['price'] });
export type TierInput = z.input<typeof tierSchema>;

export async function saveBundleTier(lpId: string, input: TierInput, tierId?: string) {
  return run(async () => {
    const b = tierSchema.parse(input);
    const lp = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, select: { id: true, slug: true } });
    if (!lp) throw new Error('Landing page not found.');
    // Combo: every product/variant must exist now; qty is stored as the total item count (for display / num_items).
    const combo = b.comboItems.map((c) => ({ productId: c.productId, variantId: c.variantId || null, qty: c.qty }));
    if (combo.length) {
      const products = await db.product.findMany({
        where: { id: { in: [...new Set(combo.map((c) => c.productId))] } },
        select: { id: true, name: true, images: true, status: true, variants: { orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, price: true, stock: true, images: true, active: true } } },
      });
      for (const c of combo) {
        const p = products.find((x) => x.id === c.productId);
        if (!p) throw new Error('A combo product no longer exists.');
        if (p.status !== 'ACTIVE') throw new Error(`${p.name} is not active.`);
        if (!pickVariant(p, c.variantId)) throw new Error(`${p.name}: the chosen option is not available.`);
      }
    }
    const data = {
      ...b,
      qty: combo.length ? combo.reduce((s, c) => s + c.qty, 0) : b.qty,
      comboItems: combo as Prisma.InputJsonValue,
      compareAtPrice: b.compareAtPrice && b.compareAtPrice > b.price ? b.compareAtPrice : null,
    };
    const t = await db.$transaction(async (tx) => {
      if (b.isDefault) await tx.landingPageBundleTier.updateMany({ where: { landingPageId: lp.id }, data: { isDefault: false } });
      if (tierId) {
        const own = await tx.landingPageBundleTier.findFirst({ where: { id: tierId, landingPageId: lp.id }, select: { id: true } });
        if (!own) throw new Error('Offer tier not found.');
        return tx.landingPageBundleTier.update({ where: { id: tierId }, data });
      }
      const last = await tx.landingPageBundleTier.findFirst({ where: { landingPageId: lp.id }, orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
      return tx.landingPageBundleTier.create({ data: { ...data, landingPageId: lp.id, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    });
    refresh(lp.id, lp.slug);
    return { id: t.id };
  });
}

export async function deleteBundleTier(tierId: string) {
  return run(async () => {
    const t = await db.landingPageBundleTier.delete({ where: { id: id.parse(tierId) }, include: { landingPage: { select: { slug: true } } } });
    refresh(t.landingPageId, t.landingPage.slug);
    return null;
  });
}

export async function moveBundleTier(tierId: string, dir: -1 | 1) {
  return run(async () => {
    const t = await db.landingPageBundleTier.findUnique({ where: { id: id.parse(tierId) }, include: { landingPage: { select: { slug: true } } } });
    if (!t) throw new Error('Offer tier not found.');
    const all = await db.landingPageBundleTier.findMany({ where: { landingPageId: t.landingPageId }, orderBy: { sortOrder: 'asc' }, select: { id: true } });
    const i = all.findIndex((x) => x.id === t.id);
    const j = i + dir;
    if (j < 0 || j >= all.length) return null;
    [all[i], all[j]] = [all[j], all[i]];
    await db.$transaction(all.map((x, k) => db.landingPageBundleTier.update({ where: { id: x.id }, data: { sortOrder: k } })));
    refresh(t.landingPageId, t.landingPage.slug);
    return null;
  });
}

// ── reviews ──

const reviewSchema = z.object({
  reviewerName: z.string().trim().min(1).max(80),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).default(''),
  comment: z.string().trim().max(3000).default(''),
  source: z.enum(REVIEW_SOURCES).default('MANUAL'),
  avatarUrl: z.string().trim().max(1000).default(''),
  screenshotUrls: z.array(z.string().trim().min(1).max(1000)).max(12).default([]),
  verifiedLabel: z.string().trim().max(60).default(''),
  isFeatured: z.boolean().default(false),
  shared: z.boolean().default(false), // attach to the product → shown on every landing page of that product
});
export type ReviewInput = z.input<typeof reviewSchema>;

export async function saveLandingReview(lpId: string, input: ReviewInput, reviewId?: string) {
  return run(async () => {
    const { shared, ...b } = reviewSchema.parse(input);
    if (!b.comment && !b.screenshotUrls.length) throw new Error('Add a comment or at least one screenshot.');
    const lp = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, select: { id: true, slug: true, productId: true } });
    if (!lp) throw new Error('Landing page not found.');
    if (shared && !lp.productId) throw new Error('Link a product first to share reviews across its landing pages.');
    const owner = shared ? { landingPageId: null, productId: lp.productId } : { landingPageId: lp.id, productId: lp.productId };
    if (reviewId) {
      const own = await db.landingPageReview.findFirst({ where: { id: reviewId, ...reviewWhere(lp, true) }, select: { id: true } });
      if (!own) throw new Error('Review not found.');
      await db.landingPageReview.update({ where: { id: reviewId }, data: { ...b, ...owner } });
    } else {
      const last = await db.landingPageReview.findFirst({ where: reviewWhere(lp, true), orderBy: { sortOrder: 'desc' }, select: { sortOrder: true } });
      await db.landingPageReview.create({ data: { ...b, ...owner, sortOrder: (last?.sortOrder ?? -1) + 1 } });
    }
    refresh(lp.id, lp.slug);
    return null;
  });
}

export async function deleteLandingReview(lpId: string, reviewId: string) {
  return run(async () => {
    const lp = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, select: { id: true, slug: true, productId: true } });
    if (!lp) throw new Error('Landing page not found.');
    const r = await db.landingPageReview.deleteMany({ where: { id: id.parse(reviewId), ...reviewWhere(lp, true) } });
    if (!r.count) throw new Error('Review not found.');
    refresh(lp.id, lp.slug);
    return null;
  });
}

export async function moveLandingReview(lpId: string, reviewId: string, dir: -1 | 1) {
  return run(async () => {
    const lp = await db.landingPage.findUnique({ where: { id: id.parse(lpId) }, select: { id: true, slug: true, productId: true } });
    if (!lp) throw new Error('Landing page not found.');
    const all = await db.landingPageReview.findMany({ where: reviewWhere(lp, true), orderBy: REVIEW_ORDER, select: { id: true } });
    const i = all.findIndex((x) => x.id === reviewId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= all.length) return null;
    [all[i], all[j]] = [all[j], all[i]];
    await db.$transaction(all.map((x, k) => db.landingPageReview.update({ where: { id: x.id }, data: { sortOrder: k } })));
    refresh(lp.id, lp.slug);
    return null;
  });
}
