import { db } from '@/lib/db';
import { normalizePhone, dt, money } from '@/lib/utils';
import { OrderStatusBadge } from '@/components/ui/bits';

export const metadata = { title: 'Track your order' };

export default async function TrackPage({ searchParams }: { searchParams: { number?: string; phone?: string } }) {
  const number = (searchParams.number || '').trim().toUpperCase();
  const phone = normalizePhone(searchParams.phone || '');
  const searched = !!(number && phone);
  const order = searched
    ? await db.order.findFirst({ where: { number, phone }, include: { items: true, events: { where: { type: { in: ['CREATED', 'STATUS', 'PAYMENT'] } }, orderBy: { createdAt: 'asc' } } } })
    : null;
  return (
    <div className="container-x max-w-2xl py-10 sm:py-14">
      <h1 className="font-display text-3xl font-semibold">Track your order</h1>
      <p className="mt-2 text-ink-600">Enter your order number and the mobile number used at checkout.</p>
      <form className="card mt-6 grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div><label className="label" htmlFor="number">Order number</label><input id="number" name="number" defaultValue={number} placeholder="BN-1001" className="input tnum uppercase" required /></div>
        <div><label className="label" htmlFor="phone">Mobile number</label><input id="phone" name="phone" defaultValue={searchParams.phone || ''} placeholder="01XXXXXXXXX" className="input tnum" required /></div>
        <button className="btn btn-primary">Track</button>
      </form>
      {searched && !order && <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-700">We could not find an order with those details. Please check and try again.</p>}
      {order && (
        <div className="card mt-6 space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="text-sm text-ink-500">Order</p><p className="text-lg font-bold tnum">{order.number}</p></div>
            <OrderStatusBadge s={order.status} />
          </div>
          {order.trackingCode && <p className="text-sm">Courier tracking: <span className="font-semibold tnum">{order.trackingCode}</span></p>}
          <ol className="space-y-4 border-l-2 border-brand-100 pl-5">
            {order.events.map((e) => (
              <li key={e.id} className="relative"><span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full bg-brand-600" /><p className="text-sm font-medium">{e.message}</p><p className="text-xs text-ink-500">{dt(e.createdAt)}</p></li>
            ))}
          </ol>
          <p className="border-t border-ink-100 pt-4 text-sm text-ink-600">{order.items.length} item(s) · Total <span className="font-semibold tnum">{money(order.total)}</span></p>
        </div>
      )}
    </div>
  );
}
