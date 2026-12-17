import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { Search } from 'lucide-react';
import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { money } from '@/lib/utils';
import { stockState } from '@/lib/stock';
import { PageHead, TabLinks } from '@/components/admin/ui';
import { Badge, Empty } from '@/components/ui/bits';

export const metadata = { title: 'Products' };
const PER = 30;

export default async function ProductsPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const u = await requirePage('products.view');
  const { q = '', status = '' } = searchParams;
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where: Prisma.ProductWhereInput = {
    ...(status ? { status: status as never } : { status: { not: 'ARCHIVED' } }),
    ...(q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { variants: { some: { sku: { contains: q, mode: 'insensitive' } } } }] } : {}),
  };
  const [rows, total, counts] = await Promise.all([
    db.product.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PER, take: PER, include: { variants: { where: { active: true } }, brand: true, category: true } }),
    db.product.count({ where }),
    db.product.groupBy({ by: ['status'], _count: true }),
  ]);
  const c = Object.fromEntries(counts.map((x) => [x.status, x._count]));
  const link = (o: Record<string, string>) => { const sp = new URLSearchParams({ ...(q && { q }), ...o }); [...sp.keys()].forEach((k) => !sp.get(k) && sp.delete(k)); const s = sp.toString(); return `/admin/products${s ? '?' + s : ''}`; };
  const pages = Math.max(1, Math.ceil(total / PER));

  return (
    <>
      <PageHead title="Products" sub={`${total} products`}>
        {can(u, 'products.manage') && <Link href="/admin/products/new" className="btn btn-primary btn-sm">+ Add product</Link>}
      </PageHead>
      <div className="mb-4 space-y-3">
        <TabLinks items={[
          { href: link({ status: '' }), label: 'All', active: !status },
          { href: link({ status: 'ACTIVE' }), label: 'Active', count: c.ACTIVE ?? 0, active: status === 'ACTIVE' },
          { href: link({ status: 'DRAFT' }), label: 'Draft', count: c.DRAFT ?? 0, active: status === 'DRAFT' },
          { href: link({ status: 'ARCHIVED' }), label: 'Archived', count: c.ARCHIVED ?? 0, active: status === 'ARCHIVED' },
        ]} />
        <form className="relative max-w-md">{status && <input type="hidden" name="status" value={status} />}<Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input name="q" defaultValue={q} placeholder="Search name or SKU…" className="input bg-white pl-9" /></form>
      </div>
      <section className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Sub-brand</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const stock = p.variants.reduce((s, v) => s + v.stock, 0);
                const worst = p.variants.map((v) => stockState(v.stock, v.lowStockAt)).sort().includes('OUT') ? 'OUT' : p.variants.some((v) => stockState(v.stock, v.lowStockAt) === 'LOW') ? 'LOW' : 'OK';
                const prices = p.variants.map((v) => v.price);
                return (
                  <tr key={p.id} className="hover:bg-ink-50/60">
                    <td>
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.images[0] || p.variants[0]?.images[0] || '/placeholder.svg'} alt="" className="h-11 w-11 rounded-lg bg-brand-50 object-cover" />
                        <span><span className="block font-semibold hover:text-brand-700">{p.name}</span><span className="text-xs text-ink-500">{p.variants.length} variant{p.variants.length !== 1 ? 's' : ''}</span></span>
                      </Link>
                    </td>
                    <td className="tnum text-ink-600">{p.variants.map((v) => v.sku).filter(Boolean).slice(0, 2).join(', ') || '—'}</td>
                    <td>{p.category?.name ?? '—'}</td><td>{p.brand?.name ?? <span className="text-ink-400">BabyNest</span>}</td>
                    <td className="tnum font-medium">{prices.length ? (Math.min(...prices) === Math.max(...prices) ? money(prices[0]) : `${money(Math.min(...prices))} – ${money(Math.max(...prices))}`) : '—'}</td>
                    <td><Badge tone={worst === 'OUT' ? 'red' : worst === 'LOW' ? 'amber' : 'green'}><span className="tnum">{stock}</span> {worst === 'OUT' ? '· out' : worst === 'LOW' ? '· low' : ''}</Badge></td>
                    <td><Badge tone={p.status === 'ACTIVE' ? 'green' : p.status === 'DRAFT' ? 'amber' : 'gray'}>{p.status.charAt(0) + p.status.slice(1).toLowerCase()}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty title="No products yet">Click “+ Add product” to create your first one.</Empty>}
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-sm"><span className="text-ink-500 tnum">Page {page} of {pages}</span>
            <div className="flex gap-2">{page > 1 && <Link href={link({ status, page: String(page - 1) })} className="btn btn-outline btn-sm">Previous</Link>}{page < pages && <Link href={link({ status, page: String(page + 1) })} className="btn btn-outline btn-sm">Next</Link>}</div></div>
        )}
      </section>
    </>
  );
}
