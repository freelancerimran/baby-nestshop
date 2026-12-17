import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { PagesEditor } from '@/components/admin/PagesEditor';

export const metadata = { title: 'Policy pages' };

export default async function PagesAdmin() {
  await requirePage('content.manage');
  const rows = await db.page.findMany({ orderBy: { title: 'asc' } });
  return (
    <>
      <PageHead title="Policy & content pages" sub="Privacy Policy, Terms & Conditions, Cancellation / Return / Refund and any extra pages you add." />
      <PagesEditor pages={rows.map((p) => ({ id: p.id, slug: p.slug, title: p.title, content: p.content, published: p.published }))} />
    </>
  );
}
