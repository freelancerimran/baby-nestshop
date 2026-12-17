import { Download, FileSpreadsheet } from 'lucide-react';
import { requirePage } from '@/lib/auth';
import { buildReport } from '@/lib/reports';
import { PRESETS, resolveRange, inputDate } from '@/lib/dates';
import { money, num, pct, PAYMENT_LABEL } from '@/lib/utils';
import { PageHead, Stat, BarList } from '@/components/admin/ui';
import { TrendChart } from '@/components/admin/TrendChart';

export const metadata = { title: 'Reports' };

export default async function ReportsPage({ searchParams }: { searchParams: { preset?: string; from?: string; to?: string } }) {
  await requirePage('reports.view');
  const { preset, from, to } = resolveRange(searchParams.preset, searchParams.from, searchParams.to);
  const r = await buildReport(from, to);
  const t = r.totals;
  const lastDay = new Date(to.getTime() - 1);
  const qs = new URLSearchParams({ preset, ...(preset === 'custom' ? { from: inputDate(from), to: inputDate(lastDay) } : {}) }).toString();
  const lib = [['this week', 'week'], ['this month', 'month'], ['last month', 'lastmonth'], ['this quarter', 'quarter']];
  const STATUS_ORDER = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'];

  return (
    <>
      <PageHead title="Reports" sub={`${inputDate(from)} → ${inputDate(lastDay)} · Bangladesh time`}>
        <a href={`/api/reports/export?${qs}&format=csv`} className="btn btn-outline btn-sm"><Download size={15} /> CSV</a>
        <a href={`/api/reports/export?${qs}&format=xlsx`} className="btn btn-dark btn-sm"><FileSpreadsheet size={15} /> Export Excel</a>
      </PageHead>

      <form className="card mb-6 flex flex-wrap items-end gap-3 p-4">
        <div><label className="label" htmlFor="preset">Timeframe</label>
          <select id="preset" name="preset" defaultValue={preset} className="input w-44">{PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</select></div>
        <div><label className="label" htmlFor="from">From</label><input id="from" type="date" name="from" defaultValue={inputDate(from)} className="input w-40 tnum" /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" type="date" name="to" defaultValue={inputDate(lastDay)} className="input w-40 tnum" /></div>
        <button className="btn btn-primary">Apply</button>
        <p className="w-full text-xs text-ink-500 sm:w-auto sm:pb-3">Pick “Custom range” to use the From/To dates.</p>
      </form>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total sales (revenue)" value={money(t.revenue)} sub={`${money(t.netSales)} net of discounts, excl. delivery`} />
        <Stat label="Gross profit" value={money(t.grossProfit)} tone="green" sub={`${pct(t.margin)} margin`} />
        <Stat label="Orders" value={num(t.orders)} tone="amber" sub={`${num(t.allOrders)} placed incl. cancelled/returned`} />
        <Stat label="Average order value" value={money(t.aov)} sub={`${num(t.units)} units sold`} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Purchases received" value={money(t.purchases)} tone="amber" sub="landed cost of received shipments" />
        <Stat label="Delivery success rate" value={pct(t.deliveryRate)} tone="green" sub="delivered ÷ (delivered + returned)" />
        <Stat label="Discounts given" value={money(t.discounts)} tone="red" sub={`${money(t.shipping)} delivery charged`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Sales trend</h2>
          <TrendChart height={260} data={r.daily.map((d) => ({ label: d.date.slice(5), value: d.revenue, extra: d.orders }))} extraLabel="Orders" />
        </section>
        <section className="card p-5">
          <h2 className="mb-4 font-semibold">Order status</h2>
          <BarList rows={STATUS_ORDER.filter((s) => r.statusCounts[s]).map((s) => ({ label: s.charAt(0) + s.slice(1).toLowerCase(), value: r.statusCounts[s] }))} format={num} tone="bg-sage-500" />
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card p-5"><h2 className="mb-4 font-semibold">By payment method</h2><BarList rows={r.payment.map((p) => ({ label: PAYMENT_LABEL[p.method] ?? p.method, value: p.amount, hint: `${p.orders} orders` }))} format={money} tone="bg-sun-500" /></section>
        <section className="card p-5"><h2 className="mb-4 font-semibold">By source</h2><BarList rows={[{ label: 'Storefront', value: r.bySource.STOREFRONT }, { label: 'Manual (admin)', value: r.bySource.ADMIN }]} format={num} /></section>
        <section className="card p-5">
          <h2 className="mb-1 font-semibold">Report library</h2><p className="mb-3 text-xs text-ink-500">Download ready-made exports</p>
          <ul className="divide-y divide-ink-100 text-sm">{lib.map(([l, p]) => (
            <li key={p} className="flex items-center justify-between py-2"><span className="capitalize">Sales · {l}</span><span className="flex gap-2"><a className="font-semibold text-brand-700 hover:underline" href={`/api/reports/export?preset=${p}&format=csv`}>CSV</a><a className="font-semibold text-brand-700 hover:underline" href={`/api/reports/export?preset=${p}&format=xlsx`}>Excel</a></span></li>
          ))}</ul>
        </section>
      </div>

      <section className="card mt-6 overflow-hidden">
        <h2 className="p-5 pb-3 font-semibold">Top products</h2>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Product</th><th>Units</th><th>Revenue</th><th>Gross profit</th></tr></thead>
          <tbody>{r.topProducts.map((p) => <tr key={p.name}><td className="font-medium">{p.name}</td><td className="tnum">{num(p.qty)}</td><td className="tnum">{money(p.revenue)}</td><td className="tnum">{money(p.profit)}</td></tr>)}
            {!r.topProducts.length && <tr><td colSpan={4} className="py-8 text-center text-ink-500">No sales in this period.</td></tr>}</tbody></table></div>
      </section>
      <p className="mt-4 text-xs text-ink-500">Revenue = order totals (incl. delivery) excluding cancelled and returned orders. Gross profit = net sales (after discounts, excluding delivery) − cost of goods, using the cost recorded on each order line.</p>
    </>
  );
}
