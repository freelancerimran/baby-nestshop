import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { activeWhere, productInclude, toCard } from '@/lib/catalog';
import { ProductGrid } from '@/components/store/ProductCard';
import { Empty } from '@/components/ui/bits';

export async function generateMetadata({ params }: { params: { slug: string } }) {
  const b = await db.brand.findUnique({ where: { slug: params.slug } });
  return { title: b?.name ?? 'Brand', description: b?.description || undefined };
}

export default async function BrandPage({ params }: { params: { slug: string } }) {
  const brand = await db.brand.findUnique({ where: { slug: params.slug } });
  if (!brand || !brand.active) notFound();
  const products = await db.product.findMany({ where: { ...activeWhere, brandId: brand.id }, include: productInclude, orderBy: { createdAt: 'desc' } });
  return (
    <div className="container-x py-8">
      <section className="relative mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-100 to-brand-50 p-6 sm:p-10">
        {brand.bannerUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={brand.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="relative flex flex-col items-start gap-5 sm:flex-row sm:items-center">
          <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white shadow-card">
            {brand.logoUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={brand.logoUrl} alt={brand.name} className="h-full w-full object-contain p-2" /> : <span className="font-display text-4xl font-bold text-brand-700">{brand.name.slice(0, 1)}</span>}
          </span>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-700">A BabyNest brand</p>
            <h1 className="font-display text-3xl font-semibold sm:text-4xl">{brand.name}</h1>
            {brand.description && <p className="mt-2 max-w-2xl text-ink-700">{brand.description}</p>}
          </div>
        </div>
      </section>
      {products.length ? <ProductGrid items={products.map(toCard)} /> : <div className="card"><Empty title="No products yet">New products from {brand.name} are coming soon.</Empty></div>}
    </div>
  );
}
