import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { db } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { buildReport } from '@/lib/reports';
import { resolveRange } from '@/lib/dates';
import { dt, money, num } from '@/lib/utils';
import { PageHead, Stat, BarList } from '@/components/admin/ui';
import { TrendChart } from '@/components/admin/TrendChart';
import { OrderStatusBadge, PayStatusBadge } from '@/components/ui/bits';

export default async function Dashboard({ searchParams }: { searchParams: { denied?: string } }) {
  const u = await requireUser();
  const showReports = can(u, 'reports.view');
  const showOrders = can(u, 'orders.view');
  const showStock = can(u, 'stock.view');
  const today = resolveRange('today');
  const l30 = resolveRange('last30');
  const month = resolveRange('month');
  const [rToday, r30, rMonth, recent, lowRows, awaiting] = await Promise.all([
    showReports ? buildReport(today.from, today.to) : null,
    showReports ? buildReport(l30.from, l30.to) : null,
    showReports ? buildReport(month.from, month.to) : null,
    showOrders ? db.order.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }) : [],
    showStock ? db.variant.findMany({ where: { active: true, product: { status: 'ACTIVE' } }, include: { product: { select: { name: true } } }, orderBy: { stock: 'asc' }, take: 200 }) : [],
    showOrders ? db.order.count({ where: { paymentStatus: 'PENDING_VERIFICATION', status: { notIn: ['CANCELLED', 'RETURNED'] } } }) : 0,
  ]);
  const low = lowRows.filter((v) => v.stock <= v.lowStockAt);

  return (
    <>
      {searchParams.denied && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-800">You do not have permission to open that page.</p>}
      <PageHead title={`Welcome, ${u.name.split(' ')[0]}`} sub="Here is what is happening in your store.">
        {can(u, 'orders.create') && <Link href="/admin/orders?new=1" className="btn btn-primary btn-sm">+ New order</Link>}
      </PageHead>

      {(awaiting > 0 || low.length > 0) && (
        <div className="mb-6 grid gap-3 md:grid-cols-2">
          {awaiting > 0 && <Link href="/admin/orders?status=VERIFY" className="flex items-center gap-3 rounded-2xl bg-sun-100 p-4 text-sm font-medium text-amber-900"><AlertTriangle size={18} /> {awaiting} bKash/Nagad payment{awaiting > 1 ? 's' : ''} waiting for verification</Link>}
          {low.length > 0 && <Link href="/admin/stock?filter=low" className="flex items-center gap-3 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-800"><AlertTriangle size={18} /> {low.length} product variant{low.length > 1 ? 's are' : ' is'} low or out of stock</Link>}
        </div>
      )}

      {showReports && rToday && rMonth && r30 && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Revenue today" value={money(rToday.totals.revenue)} sub={`${rToday.totals.orders} orders`} />
            <Stat label="Revenue this month" value={money(rMonth.totals.revenue)} sub={`${rMonth.totals.orders} orders`} tone="green" />
            <Stat label="Gross profit (month)" value={money(rMonth.totals.grossProfit)} sub={`${rMonth.totals.margin.toFixed(1)}% margin`} tone="amber" />
            <Stat label="Avg. order value (month)" value={money(rMonth.totals.aov)} sub="excl. cancelled / returned" />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
            <section className="card p-5">
              <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Revenue trend · last 30 days</h2><Link href="/admin/reports" className="text-sm font-semibold text-brand-700 hover:underline">Full report →</Link></div>
              <TrendChart data={r30.daily.map((d) => ({ label: d.date.slice(5), value: d.revenue, extra: d.orders }))} extraLabel="Orders" />
            </section>
            <section className="card p-5">
              <h2 className="mb-4 font-semibold">Top products · 30 days</h2>
              <BarList rows={r30.topProducts.slice(0, 6).map((p) => ({ label: p.name, value: p.revenue, hint: `${p.qty} sold` }))} format={money} />
            </section>
          </div>
        </>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        {showOrders && (
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3"><h2 className="font-semibold">Recent orders</h2><Link href="/admin/orders" className="text-sm font-semibold text-brand-700 hover:underline">View all →</Link></div>
            <div className="overflow-x-auto">
              <table className="tbl"><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Payment</th><th>Status</th><th>Placed</th></tr></thead>
                <tbody>
                  {recent.map((o) => (
                    <tr key={o.id} className="hover:bg-ink-50/60">
                      <td><Link href={`/admin/orders?id=${o.id}`} className="font-semibold tnum text-brand-700 hover:underline">{o.number}</Link>{o.source === 'ADMIN' && <span className="ml-1.5 text-[10px] font-bold uppercase text-ink-400">manual</span>}</td>
                      <td>{o.customerName}</td><td className="tnum font-medium">{money(o.total)}</td><td><PayStatusBadge s={o.paymentStatus} /></td><td><OrderStatusBadge s={o.status} /></td><td className="whitespace-nowrap text-ink-500">{dt(o.createdAt)}</td>
                    </tr>
                  ))}
                  {!recent.length && <tr><td colSpan={6} className="py-10 text-center text-ink-500">No orders yet.</td></tr>}
                </tbody></table>
            </div>
          </section>
        )}
        {showStock && (
          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">Low stock alerts</h2><Link href="/admin/stock?filter=low" className="text-sm font-semibold text-brand-700 hover:underline">Manage →</Link></div>
            {low.length === 0 ? <p className="py-6 text-center text-sm text-ink-500">All products are healthy.</p> : (
              <ul className="divide-y divide-ink-100">
                {low.slice(0, 8).map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0 truncate">{v.product.name}{v.name !== 'Default' && <span className="text-ink-500"> · {v.name}</span>}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold tnum ${v.stock <= 0 ? 'bg-red-100 text-red-700' : 'bg-sun-100 text-amber-800'}`}>{v.stock <= 0 ? 'Out' : `${num(v.stock)} left`}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  );
}
