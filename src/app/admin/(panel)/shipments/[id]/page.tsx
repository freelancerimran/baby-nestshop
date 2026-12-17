import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { landedCosts } from '@/lib/finance';
import { dOnly, money, pct, num } from '@/lib/utils';
import { inputDate } from '@/lib/dates';
import { PageHead, Stat } from '@/components/admin/ui';
import { Badge } from '@/components/ui/bits';
import { ShipmentForm } from '@/components/admin/ShipmentForm';
import { ShipmentActions } from '@/components/admin/ShipmentActions';

export const metadata = { title: 'Shipment' };

export default async function ShipmentPage({ params }: { params: { id: string } }) {
  await requirePage('shipments.manage');
  const s = await db.shipment.findUnique({ where: { id: params.id }, include: { items: { include: { variant: { include: { product: { select: { name: true, images: true } } } } } } } });
  if (!s) notFound();

  if (s.status === 'DRAFT' || s.status === 'ORDERED') {
    return (
      <>
        <PageHead title={`Shipment ${s.ref}`} sub="Edit before it arrives. Receive it to add the stock."><ShipmentActions id={s.id} status={s.status} /></PageHead>
        <ShipmentForm initial={{
          id: s.id, ref: s.ref, supplier: s.supplier, source: s.source, date: inputDate(s.date), status: s.status, shippingCost: s.shippingCost, otherCost: s.otherCost, notes: s.notes,
          items: s.items.map((i) => ({ variantId: i.variantId, name: i.variant.product.name, variant: i.variant.name === 'Default' ? '' : i.variant.name, image: i.variant.images[0] || i.variant.product.images[0] || '', price: i.variant.price, qty: i.qty, unitCost: i.unitCost })),
        }} />
      </>
    );
  }

  const extra = s.shippingCost + s.otherCost;
  const landed = landedCosts(s.items, extra);
  const purchase = s.items.reduce((t, i) => t + i.qty * i.unitCost, 0);
  const total = purchase + extra;
  const revenue = s.items.reduce((t, i) => t + i.qty * i.variant.price, 0);
  return (
    <>
      <PageHead title={`Shipment ${s.ref}`} sub={`${s.supplier}${s.source ? ' · ' + s.source : ''} · ${dOnly(s.date)}`}>
        <Badge tone={s.status === 'RECEIVED' ? 'green' : 'red'}>{s.status.charAt(0) + s.status.slice(1).toLowerCase()}</Badge>
        <Link href="/admin/shipments" className="btn btn-outline btn-sm">Back</Link>
      </PageHead>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Product cost" value={money(purchase)} /><Stat label="Shipping & other" value={money(extra)} tone="amber" />
        <Stat label="Total landed cost" value={money(total)} tone="red" /><Stat label="Est. gross profit" value={money(revenue - total)} tone="green" sub={`${pct(revenue > 0 ? ((revenue - total) / revenue) * 100 : 0)} margin on ${money(revenue)}`} />
      </div>
      <section className="card overflow-hidden"><div className="overflow-x-auto"><table className="tbl">
        <thead><tr><th>Product</th><th>Qty</th><th>Unit cost</th><th>Landed unit</th><th>Selling price</th><th>Unit profit</th></tr></thead>
        <tbody>{s.items.map((i, k) => (<tr key={i.id}><td className="font-medium">{i.variant.product.name}{i.variant.name !== 'Default' && <span className="text-ink-500"> · {i.variant.name}</span>}</td><td className="tnum">{num(i.qty)}</td><td className="tnum">{money(i.unitCost)}</td><td className="tnum">{money(i.landedUnitCost || landed[k])}</td><td className="tnum">{money(i.variant.price)}</td><td className="tnum font-semibold">{money(i.variant.price - (i.landedUnitCost || landed[k]))}</td></tr>))}</tbody></table></div></section>
      {s.notes && <p className="mt-4 rounded-xl bg-ink-100 p-3 text-sm text-ink-700">{s.notes}</p>}
      {s.receivedAt && <p className="mt-3 text-xs text-ink-500">Received on {dOnly(s.receivedAt)}. Stock was increased automatically.</p>}
    </>
  );
}
