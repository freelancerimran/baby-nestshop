import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { PageHead } from '@/components/admin/ui';
import { ProductForm } from '@/components/admin/ProductForm';

export const metadata = { title: 'Edit product' };

export default async function EditProduct({ params }: { params: { id: string } }) {
  const u = await requirePage('products.view');
  const p = await db.product.findUnique({ where: { id: params.id }, include: { variants: { where: { active: true }, orderBy: { sortOrder: 'asc' } } } });
  if (!p) notFound();
  const [categories, brands] = await Promise.all([db.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }), db.brand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })]);
  return (
    <>
      <PageHead title={p.name} sub="Edit product" />
      <ProductForm
        canManage={can(u, 'products.manage')} categories={categories} brands={brands}
        initial={{
          id: p.id, name: p.name, slug: p.slug, description: p.description, categoryId: p.categoryId ?? '', brandId: p.brandId ?? '', status: p.status, featured: p.featured, images: p.images,
          variants: p.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku ?? '', price: v.price, comparePrice: v.comparePrice, costPrice: v.costPrice, stock: v.stock, lowStockAt: v.lowStockAt, images: v.images })),
        }}
      />
    </>
  );
}
