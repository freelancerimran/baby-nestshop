import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';
import { activeWhere, productInclude, toCard } from '@/lib/catalog';
import { ProductGrid } from '@/components/store/ProductCard';
import { Empty } from '@/components/ui/bits';
import { cn } from '@/lib/utils';

export const metadata = { title: 'Shop' };
const PER = 20;
const SORTS = [
  { v: 'new', l: 'Newest' }, { v: 'price_asc', l: 'Price: low to high' }, { v: 'price_desc', l: 'Price: high to low' }, { v: 'name', l: 'Name A–Z' },
];

export default async function ShopPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const { q = '', category = '', brand = '', sort = 'new' } = searchParams;
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where: Prisma.ProductWhereInput = {
    ...activeWhere,
    ...(category ? { category: { slug: category } } : {}),
    ...(brand ? { brand: { slug: brand } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }, { brand: { name: { contains: q, mode: 'insensitive' } } }] } : {}),
  };
  const [cats, brands, total] = await Promise.all([
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    db.brand.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    db.product.count({ where }),
  ]);
  let rows = await db.product.findMany({
    where, include: productInclude, orderBy: sort === 'name' ? { name: 'asc' } : { createdAt: 'desc' },
    ...(sort === 'new' || sort === 'name' ? { skip: (page - 1) * PER, take: PER } : {}),
  });
  if (sort === 'price_asc' || sort === 'price_desc') {
    const min = (p: (typeof rows)[number]) => Math.min(...p.variants.map((v) => v.price));
    rows = rows.sort((a, b) => (sort === 'price_asc' ? min(a) - min(b) : min(b) - min(a))).slice((page - 1) * PER, page * PER);
  }
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (o: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const m = { q, category, brand, sort, ...o };
    Object.entries(m).forEach(([k, v]) => { if (v && !(k === 'sort' && v === 'new') && !(k === 'page' && v === '1')) sp.set(k, v); });
    const s = sp.toString();
    return `/shop${s ? '?' + s : ''}`;
  };
  const activeCat = cats.find((c) => c.slug === category);

  return (
    <div className="container-x py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold">{q ? `Results for “${q}”` : activeCat?.name || 'All products'}</h1>
          <p className="mt-1 text-sm text-ink-500 tnum">{total} {total === 1 ? 'product' : 'products'}</p>
        </div>
        <form action="/shop" className="flex items-center gap-2">
          {q && <input type="hidden" name="q" value={q} />}{category && <input type="hidden" name="category" value={category} />}{brand && <input type="hidden" name="brand" value={brand} />}
          <label htmlFor="sort" className="text-sm text-ink-500">Sort</label>
          <select id="sort" name="sort" defaultValue={sort} className="input w-auto py-2">
            {SORTS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
          </select>
          <button className="btn btn-outline btn-sm">Apply</button>
        </form>
      </div>
      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-6">
          <FilterGroup title="Categories">
            <FilterLink active={!category} href={href({ category: '', page: '1' })}>All</FilterLink>
            {cats.map((c) => <FilterLink key={c.id} active={category === c.slug} href={href({ category: c.slug, page: '1' })}>{c.name}</FilterLink>)}
          </FilterGroup>
          {brands.length > 0 && (
            <FilterGroup title="Brands">
              <FilterLink active={!brand} href={href({ brand: '', page: '1' })}>All brands</FilterLink>
              {brands.map((b) => <FilterLink key={b.id} active={brand === b.slug} href={href({ brand: b.slug, page: '1' })}>{b.name}</FilterLink>)}
            </FilterGroup>
          )}
        </aside>
        <div>
          {rows.length === 0 ? (
            <div className="card"><Empty title="No products found">Try another search or clear filters.</Empty></div>
          ) : (
            <ProductGrid items={rows.map(toCard)} />
          )}
          {pages > 1 && (
            <nav className="mt-8 flex flex-wrap justify-center gap-2" aria-label="Pagination">
              {Array.from({ length: pages }).map((_, i) => (
                <Link key={i} href={href({ page: String(i + 1) })} className={cn('chip tnum !px-3.5 !py-1.5', page === i + 1 && 'chip-on')}>{i + 1}</Link>
              ))}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-2.5 text-sm font-bold uppercase tracking-wide text-ink-800">{title}</h2>
      <div className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">{children}</div>
    </div>
  );
}
function FilterLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn('rounded-full px-3.5 py-1.5 text-sm transition lg:rounded-lg lg:px-3 lg:py-2', active ? 'bg-brand-600 font-semibold text-white' : 'bg-ink-50 text-ink-700 hover:bg-brand-50 hover:text-brand-700 lg:bg-transparent')}>{children}</Link>
  );
}
