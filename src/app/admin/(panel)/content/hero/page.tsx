import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { SlideManager } from '@/components/admin/SlideManager';

export const metadata = { title: 'Hero slider' };

export default async function HeroPage() {
  await requirePage('content.manage');
  const rows = await db.heroSlide.findMany({ orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] });
  return (
    <>
      <PageHead title="Hero slider" sub="Create, reorder and toggle the slides on your homepage." />
      <SlideManager kind="hero" items={rows.map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, ctaLabel: s.ctaLabel, link: s.ctaHref, imageUrl: s.imageUrl, bgColor: s.bgColor, active: s.active }))} />
    </>
  );
}
