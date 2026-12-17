import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { activeWhere, productInclude, toCard } from '@/lib/catalog';
import { ProductView } from '@/components/store/ProductView';
import { PremiumCard } from '@/components/store/PremiumCard';
import { renderMarkdown } from '@/lib/markdown';
import { offersForProduct } from '@/lib/coupons';

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const p = await db.product.findUnique({ where: { slug: params.slug }, select: { name: true, description: true, images: true } });
  return { title: p?.name ?? 'Product', description: p?.description?.slice(0, 160), openGraph: p?.images[0] ? { images: [p.images[0]] } : undefined };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const p = await db.product.findUnique({ where: { slug: params.slug }, include: productInclude });
  if (!p || p.status !== 'ACTIVE' || !p.variants.length) notFound();
  const related = await db.product.findMany({
    where: { ...activeWhere, id: { not: p.id }, OR: [{ categoryId: p.categoryId ?? undefined }, { brandId: p.brandId ?? undefined }] },
    include: productInclude, take: 4, orderBy: { createdAt: 'desc' },
  });
  const [store, offers] = await Promise.all([getSetting('store'), offersForProduct({ id: p.id, categoryId: p.categoryId, brandId: p.brandId })]);
  return (
    <div className="container-x py-6 sm:py-10">
      <ProductView p={{
        id: p.id, slug: p.slug, name: p.name, images: p.images, sku: '',
        brand: p.brand ? { name: p.brand.name, slug: p.brand.slug, logoUrl: p.brand.logoUrl || '' } : null,
        category: p.category ? { name: p.category.name, slug: p.category.slug } : null,
        descriptionHtml: p.description ? renderMarkdown(p.description) : '',
        delivery: { inside: store.shippingInsideDhaka, outside: store.shippingOutsideDhaka, freeOver: store.freeShippingOver, phone: store.phone },
        offers,
        variants: p.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku ?? '', price: v.price, comparePrice: v.comparePrice, stock: v.stock, images: v.images })),
      }} />
      {related.length > 0 && (
        <section className="mt-20 sm:mt-24">
          <h2 className="mb-8 text-3xl leading-tight sm:text-4xl">You may also like</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-7 md:grid-cols-3 lg:grid-cols-4">
            {related.map((r, i) => <PremiumCard key={r.id} p={toCard(r)} i={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}
