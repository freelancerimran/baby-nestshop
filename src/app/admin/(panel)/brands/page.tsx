import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { PageHead } from '@/components/admin/ui';
import { TaxonomyManager } from '@/components/admin/TaxonomyManager';

export const metadata = { title: 'Sub-brands' };

export default async function BrandsPage() {
  const u = await requirePage('products.view');
  const rows = await db.brand.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { products: true } } } });
  return (
    <>
      <PageHead title="Sub-brands" sub="Child brands inside the BabyNest store (e.g. Nestlya Digital). Each has its own logo and brand page." />
      <TaxonomyManager kind="brand" canManage={can(u, 'products.manage')} items={rows.map((b) => ({ id: b.id, name: b.name, slug: b.slug, description: b.description, logoUrl: b.logoUrl, bannerUrl: b.bannerUrl, active: b.active, sortOrder: b.sortOrder, count: b._count.products }))} />
    </>
  );
}
