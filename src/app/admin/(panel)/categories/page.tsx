import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { PageHead } from '@/components/admin/ui';
import { TaxonomyManager } from '@/components/admin/TaxonomyManager';

export const metadata = { title: 'Categories' };

export default async function CategoriesPage() {
  const u = await requirePage('products.view');
  const rows = await db.category.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { products: true } } } });
  return (
    <>
      <PageHead title="Categories" sub="Shown as “Popular categories” on the homepage and in shop filters." />
      <TaxonomyManager kind="category" canManage={can(u, 'products.manage')} items={rows.map((c) => ({ id: c.id, name: c.name, slug: c.slug, description: '', logoUrl: c.imageUrl, bannerUrl: '', active: c.active, sortOrder: c.sortOrder, count: c._count.products }))} />
    </>
  );
}
