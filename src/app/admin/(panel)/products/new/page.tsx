import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { ProductForm } from '@/components/admin/ProductForm';

export const metadata = { title: 'Add product' };

export default async function NewProduct() {
  await requirePage('products.manage');
  const [categories, brands] = await Promise.all([db.category.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }), db.brand.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } })]);
  return (
    <>
      <PageHead title="Add product" />
      <ProductForm canManage categories={categories} brands={brands} initial={{ name: '', slug: '', description: '', categoryId: '', brandId: '', status: 'ACTIVE', featured: false, images: [], variants: [] }} />
    </>
  );
}
