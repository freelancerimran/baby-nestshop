import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { getSetting } from '@/lib/settings';
import { HOME_SCHEMA } from '@/lib/setting-schemas';
import { PageHead } from '@/components/admin/ui';
import { SettingsForm } from '@/components/admin/SettingsForm';
import { SlideManager } from '@/components/admin/SlideManager';

export const metadata = { title: 'Homepage & banners' };

export default async function HomeContentPage() {
  await requirePage('content.manage');
  const [home, banners] = await Promise.all([getSetting('home'), db.banner.findMany({ where: { slot: 'PROMO' }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] })]);
  return (
    <>
      <PageHead title="Homepage & banners" sub="Edit promo banners, trust cards, reviews and section visibility." />
      <h2 className="mb-3 text-lg font-semibold">Promo banners</h2>
      <SlideManager kind="banner" items={banners.map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, ctaLabel: s.ctaLabel, link: s.href, imageUrl: s.imageUrl, bgColor: s.bgColor, active: s.active }))} />
      <h2 className="mb-3 mt-10 text-lg font-semibold">Sections & text</h2>
      <SettingsForm settingKey="home" initial={home as never} sections={HOME_SCHEMA} />
    </>
  );
}
