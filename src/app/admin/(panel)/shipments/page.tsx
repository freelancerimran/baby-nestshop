import Link from 'next/link';
import { requirePage } from '@/lib/auth';
import { inventoryValue, shipmentsWithFinance } from '@/lib/finance';
import { dOnly, money, num, pct } from '@/lib/utils';
import { PageHead, Stat } from '@/components/admin/ui';
import { Badge, Empty } from '@/components/ui/bits';

export const metadata = { title: 'Shipments & finance' };
const TONE: Record<string, string> = { DRAFT: 'gray', ORDERED: 'amber', RECEIVED: 'green', CANCELLED: 'red' };

export default async function ShipmentsPage() {
  await requirePage('shipments.manage');
  const [rows, inv] = await Promise.all([shipmentsWithFinance(), inventoryValue()]);
  const live = rows.filter((s) => s.status !== 'CANCELLED');
  const received = rows.filter((s) => s.status === 'RECEIVED');
  const tc = received.reduce((s, x) => s + x.totalCost, 0), rev = received.reduce((s, x) => s + x.revenue, 0), pr = rev - tc;
  const open = live.filter((s) => s.status !== 'RECEIVED');
  return (
    <>
      <PageHead title="Shipments & finance" sub="Record incoming stock, see landed cost and expected profitability.">
        <Link href="/admin/shipments/new" className="btn btn-primary btn-sm">+ New shipment</Link>
      </PageHead>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Landed cost (received)" value={money(tc)} sub={`${received.length} shipments`} />
        <Stat label="Expected revenue" value={money(rev)} tone="green" sub="at current selling prices" />
        <Stat label="Est. gross profit" value={money(pr)} tone="amber" sub={`${pct(rev > 0 ? (pr / rev) * 100 : 0)} margin`} />
        <Stat label="Inventory value" value={money(inv.cost)} sub={`${num(inv.units)} units · retail ${money(inv.retail)}`} />
      </div>
      {open.length > 0 && <p className="mt-4 rounded-xl bg-sun-100 p-3 text-sm font-medium text-amber-900">{open.length} shipment{open.length > 1 ? 's' : ''} on the way / in draft: {money(open.reduce((s, x) => s + x.totalCost, 0))} committed.</p>}
      <section className="card mt-6 overflow-hidden"><div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>Reference</th><th>Supplier / source</th><th>Date</th><th>Units</th><th>Landed cost</th><th>Expected revenue</th><th>Est. profit</th><th>Status</th></tr></thead>
        <tbody>{rows.map((s) => (
          <tr key={s.id} className="hover:bg-ink-50/60">
            <td><Link href={`/admin/shipments/${s.id}`} className="font-semibold text-brand-700 hover:underline">{s.ref}</Link></td>
            <td>{s.supplier}{s.source && <span className="block text-xs text-ink-500">{s.source}</span>}</td>
            <td className="whitespace-nowrap text-ink-500">{dOnly(s.date)}</td><td className="tnum">{num(s.units)}</td>
            <td className="tnum font-medium">{money(s.totalCost)}</td><td className="tnum">{money(s.revenue)}</td>
            <td className={`tnum font-semibold ${s.profit < 0 ? 'text-red-600' : 'text-sage-700'}`}>{money(s.profit)} <span className="text-xs font-normal text-ink-400">{pct(s.margin)}</span></td>
            <td><Badge tone={TONE[s.status]}>{s.status.charAt(0) + s.status.slice(1).toLowerCase()}</Badge></td>
          </tr>))}</tbody></table></div>{!rows.length && <Empty title="No shipments yet">Record your first incoming shipment to track landed cost and profit.</Empty>}</section>
    </>
  );
}
