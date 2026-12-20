import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getUser } from '@/lib/auth';
import { canManageLanding, reviewWhere, REVIEW_ORDER, toReviewDTO } from '@/lib/landing/queries';
import { isSectionType, parseSectionConfig } from '@/lib/landing/sections';
import { REVIEW_SOURCES, type ReviewSource } from '@/lib/landing/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET /api/lp/reviews?lp=<id>&page=1&source=MESSENGER[&preview=<token>] – "Load more" + source filter for landing reviews. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const lpId = (q.get('lp') || '').slice(0, 40);
  const page = Math.max(0, Math.min(500, Math.floor(Number(q.get('page')) || 0)));
  const src = q.get('source') || '';
  const source = (REVIEW_SOURCES as readonly string[]).includes(src) ? (src as ReviewSource) : undefined;
  if (!lpId) return NextResponse.json({ error: 'Missing page' }, { status: 400 });

  const lp = await db.landingPage.findUnique({
    where: { id: lpId },
    select: { id: true, productId: true, published: true, previewToken: true, sections: { where: { type: 'REVIEWS' }, take: 1 } },
  });
  if (!lp) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (!lp.published && q.get('preview') !== lp.previewToken && !canManageLanding(await getUser()))
    return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const row = lp.sections[0];
  const cfg = row && isSectionType(row.type) ? parseSectionConfig('REVIEWS', row.config) : parseSectionConfig('REVIEWS', {});
  const where = reviewWhere(lp, cfg.includeProductReviews, source);
  const [items, total] = await Promise.all([
    db.landingPageReview.findMany({ where, orderBy: REVIEW_ORDER, skip: page * cfg.pageSize, take: cfg.pageSize }),
    db.landingPageReview.count({ where }),
  ]);
  return NextResponse.json({ items: items.map(toReviewDTO), total, hasMore: (page + 1) * cfg.pageSize < total });
}
