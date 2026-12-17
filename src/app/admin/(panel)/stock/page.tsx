import Link from 'next/link';
import { Search } from 'lucide-react';
import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { inventoryValue } from '@/lib/finance';
import { stockState } from '@/lib/stock';
import { dt, money, num } from '@/lib/utils';
import { PageHead, Stat, TabLinks } from '@/components/admin/ui';
import { Badge, Empty } from '@/components/ui/bits';
import { AdjustStock } from '@/components/admin/AdjustStock';

export const metadata = { title: 'Stock' };

export default async function StockPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const u = await requirePage('stock.view');
  const { filter = '', q = '', tab = '' } = searchParams;
  const variants = await db.variant.findMany({
    where: { active: true, product: { status: { not: 'ARCHIVED' } }, ...(q ? { OR: [{ product: { name: { contains: q, mode: 'insensitive' } } }, { name: { contains: q, mode: 'insensitive' } }, { sku: { contains: q, mode: 'insensitive' } }] } : {}) },
    include: { product: { select: { name: true, images: true } } }, orderBy: [{ stock: 'asc' }, { product: { name: 'asc' } }],
  });
  const inv = await inventoryValue();
  const withState = variants.map((v) => ({ ...v, state: stockState(v.stock, v.lowStockAt) }));
  const cOut = withState.filter((v) => v.state === 'OUT').length, cLow = withState.filter((v) => v.state === 'LOW').length;
  const shown = withState.filter((v) => !filter || (filter === 'low' ? v.state === 'LOW' : filter === 'out' ? v.state === 'OUT' : v.state === 'OK'));
  const log = tab === 'log' ? await db.stockAdjustment.findMany({ orderBy: { createdAt: 'desc' }, take: 150, include: { variant: { include: { product: { select: { name: true } } } }, user: { select: { name: true } } } }) : [];
  const link = (o: Record<string, string>) => { const sp = new URLSearchParams({ ...(q && { q }), ...o }); [...sp.keys()].forEach((k) => !sp.get(k) && sp.delete(k)); const s = sp.toString(); return `/admin/stock${s ? '?' + s : ''}`; };
  const canAdjust = can(u, 'stock.adjust');

  return (
    <>
      <PageHead title="Stock" sub="Live inventory by variant, with a full audit trail of every change." />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Units in stock" value={num(inv.units)} />
        <Stat label="Inventory value (cost)" value={money(inv.cost)} tone="green" />
        <Stat label="Low stock" value={cLow} tone="amber" sub="at or below threshold" />
        <Stat label="Out of stock" value={cOut} tone="red" />
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <TabLinks items={[
          { href: link({ filter: '' }), label: 'All', count: withState.length, active: tab !== 'log' && !filter },
          { href: link({ filter: 'low' }), label: 'Low stock', count: cLow, active: tab !== 'log' && filter === 'low' },
          { href: link({ filter: 'out' }), label: 'Out of stock', count: cOut, active: tab !== 'log' && filter === 'out' },
          { href: link({ filter: 'ok' }), label: 'Healthy', active: tab !== 'log' && filter === 'ok' },
          { href: '/admin/stock?tab=log', label: 'Audit log', active: tab === 'log' },
        ]} />
        {tab !== 'log' && <form className="relative w-full max-w-xs">{filter && <input type="hidden" name="filter" value={filter} />}<Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input name="q" defaultValue={q} placeholder="Search product or SKU…" className="input bg-white pl-9" /></form>}
      </div>

      {tab === 'log' ? (
        <section className="card overflow-hidden"><div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>When</th><th>Product</th><th>Change</th><th>Level</th><th>Reason</th><th>By</th></tr></thead>
          <tbody>{log.map((l) => (
            <tr key={l.id}><td className="whitespace-nowrap text-ink-500">{dt(l.createdAt)}</td>
              <td>{l.variant.product.name}{l.variant.name !== 'Default' && <span className="text-ink-500"> · {l.variant.name}</span>}</td>
              <td><span className={`font-bold tnum ${l.delta > 0 ? 'text-sage-700' : 'text-red-600'}`}>{l.delta > 0 ? '+' : ''}{l.delta}</span></td>
              <td className="tnum text-ink-500">{l.before} → {l.after}</td><td>{l.reason}{l.note && <span className="text-ink-500"> · {l.note}</span>}</td><td className="text-ink-500">{l.user?.name ?? 'System'}</td></tr>
          ))}</tbody></table></div>{!log.length && <Empty title="No stock changes yet" />}</section>
      ) : (
        <section className="card overflow-hidden"><div className="overflow-x-auto"><table className="tbl">
          <thead><tr><th>Product</th><th>SKU</th><th>Stock</th><th>Alert at</th><th>Cost</th><th>Value</th><th>Status</th><th /></tr></thead>
          <tbody>{shown.map((v) => (
            <tr key={v.id}>
              <td><Link href={`/admin/products/${v.productId}`} className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={v.images[0] || v.product.images[0] || '/placeholder.svg'} alt="" className="h-10 w-10 rounded-lg bg-brand-50 object-cover" />
                <span className="font-medium hover:text-brand-700">{v.product.name}{v.name !== 'Default' && <span className="block text-xs font-normal text-ink-500">{v.name}</span>}</span></Link></td>
              <td className="tnum text-ink-500">{v.sku || '—'}</td><td className="text-base font-bold tnum">{num(v.stock)}</td><td className="tnum text-ink-500">{v.lowStockAt}</td>
              <td className="tnum">{money(v.costPrice)}</td><td className="tnum">{money(v.stock * v.costPrice)}</td>
              <td><Badge tone={v.state === 'OUT' ? 'red' : v.state === 'LOW' ? 'amber' : 'green'}>{v.state === 'OUT' ? 'Out of stock' : v.state === 'LOW' ? 'Low stock' : 'Healthy'}</Badge></td>
              <td className="text-right">{canAdjust && <AdjustStock variantId={v.id} stock={v.stock} title={`${v.product.name}${v.name !== 'Default' ? ' · ' + v.name : ''}`} />}</td>
            </tr>))}</tbody></table></div>{!shown.length && <Empty title="Nothing here" />}</section>
      )}
    </>
  );
}
