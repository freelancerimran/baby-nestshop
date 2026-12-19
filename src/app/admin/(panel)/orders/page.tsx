import Link from 'next/link';
import type { Prisma } from '@prisma/client';
import { Printer, Search } from 'lucide-react';
import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { getSetting } from '@/lib/settings';
import { enabledCouriers } from '@/lib/couriers';
import { dt, money, PAYMENT_LABEL, ORDER_STATUSES } from '@/lib/utils';
import { PageHead, TabLinks } from '@/components/admin/ui';
import { OrderStatusBadge, PayStatusBadge, Badge, Empty } from '@/components/ui/bits';
import { ClickRow } from '@/components/admin/ClickRow';
import { NewOrderModal } from '@/components/admin/NewOrderModal';
import { OrderActions } from '@/components/admin/OrderActions';
import { SyncAllButton } from '@/components/admin/SyncAllButton';
import { BulkBar, HeadCheck, RowCheck } from '@/components/admin/OrderSelect';

export const metadata = { title: 'Orders' };
const PER = 25;

export default async function OrdersPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const u = await requirePage('orders.view');
  const { status = '', q = '', id = '', source = '' } = searchParams;
  const page = Math.max(1, Number(searchParams.page) || 1);
  const where: Prisma.OrderWhereInput = {
    ...(status === 'VERIFY'
      ? { paymentStatus: 'PENDING_VERIFICATION', status: { notIn: ['CANCELLED', 'RETURNED'] } }
      : status
        ? { status: status as never }
        : {}),
    ...(source === 'ADMIN' || source === 'STOREFRONT' ? { source } : {}),
    ...(q
      ? {
          OR: [
            { number: { contains: q, mode: 'insensitive' } },
            { phone: { contains: q.replace(/\D/g, '') || q } },
            { customerName: { contains: q, mode: 'insensitive' } },
            { trxId: { contains: q, mode: 'insensitive' } },
            { trackingCode: { contains: q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [orders, total, counts, verifyCount, selected, store, couriers, variants] = await Promise.all([
    db.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * PER,
      take: PER,
      include: { items: { select: { qty: true } } },
    }),
    db.order.count({ where }),
    db.order.groupBy({ by: ['status'], _count: true }),
    db.order.count({ where: { paymentStatus: 'PENDING_VERIFICATION', status: { notIn: ['CANCELLED', 'RETURNED'] } } }),
    id
      ? db.order.findUnique({
          where: { id },
          include: {
            items: true,
            events: { orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true } } } },
            createdBy: { select: { name: true } },
          },
        })
      : null,
    getSetting('store'),
    enabledCouriers(),
    db.variant.findMany({
      take: 300,
      orderBy: { id: 'desc' },
      select: {
        id: true,
        productId: true,
        name: true,
        sku: true,
        price: true,
        stock: true,
        product: { select: { name: true } },
      },
    }),
  ]);

  const catalogVariants = variants.map((v) => ({
    variantId: v.id,
    productId: v.productId,
    label: v.name ? `${v.product.name} (${v.name})` : v.product.name,
    sku: v.sku ?? '',
    price: Number(v.price ?? 0),
    cost: 0,
    stock: Number(v.stock ?? 0),
  }));

  const cnt = Object.fromEntries(counts.map((c) => [c.status, c._count]));
  const all = counts.reduce((s, c) => s + c._count, 0);
  const qs = (o: Record<string, string>) => {
    const sp = new URLSearchParams({
      ...(status && { status }),
      ...(q && { q }),
      ...(source && { source }),
      ...o,
    });
    [...sp.keys()].forEach((k) => !sp.get(k) && sp.delete(k));
    const s = sp.toString();
    return `/admin/orders${s ? '?' + s : ''}`;
  };
  const pages = Math.max(1, Math.ceil(total / PER));
  const canCreate = can(u, 'orders.create');

  return (
    <>
      <PageHead title="Orders" sub={`${total} ${total === 1 ? 'order' : 'orders'} found`}>
        {orders.length > 0 && (
          <Link href={`/admin/print?ids=${orders.map((o) => o.id).join(',')}`} target="_blank" className="btn btn-outline">
            <Printer size={16} /> Print this page
          </Link>
        )}
        {can(u, 'orders.courier') && <SyncAllButton />}
        {canCreate && (
          <NewOrderModal
            initialOpen={searchParams.new === '1'}
            canDiscount={can(u, 'orders.discount')}
            couriers={couriers}
            shipping={{ inside: store.shippingInsideDhaka, outside: store.shippingOutsideDhaka, freeOver: store.freeShippingOver }}
          />
        )}
      </PageHead>

      <div className="mb-4 space-y-3">
        <TabLinks
          items={[
            { href: qs({ status: '', page: '' }), label: 'All', count: all, active: !status },
            ...(verifyCount ? [{ href: qs({ status: 'VERIFY', page: '' }), label: 'Verify payment', count: verifyCount, active: status === 'VERIFY' }] : []),
            ...ORDER_STATUSES.map((s) => ({
              href: qs({ status: s, page: '' }),
              label: s.charAt(0) + s.slice(1).toLowerCase(),
              count: cnt[s] ?? 0,
              active: status === s,
            })),
          ]}
        />
        <form className="flex flex-wrap gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative min-w-[240px] flex-1 sm:max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search order ID, phone, name, TrxID…" className="input bg-white pl-9" />
          </div>
          <select name="source" defaultValue={source} className="input w-auto bg-white">
            <option value="">All sources</option>
            <option value="STOREFRONT">Storefront</option>
            <option value="ADMIN">Manual (admin)</option>
          </select>
          <button className="btn btn-outline">Search</button>
          {(q || source) && (
            <Link href={qs({ q: '', source: '' })} className="btn btn-ghost">
              Clear
            </Link>
          )}
        </form>
      </div>

      <div className={`grid gap-6 ${selected ? 'xl:grid-cols-[1fr_440px]' : ''}`}>
        <section className="card order-2 overflow-hidden xl:order-1">
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead>
                <tr>
                  <HeadCheck ids={orders.map((o) => o.id)} />
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th>Placed</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <ClickRow key={o.id} href={qs({ id: o.id })} active={o.id === id}>
                    <RowCheck id={o.id} />
                    <td>
                      <span className="font-semibold tnum">{o.number}</span>
                      {o.source === 'ADMIN' && (
                        <Badge tone="violet" className="ml-1.5 !px-1.5 !py-0 !text-[10px]">
                          {o.channel === 'WEBSITE' ? 'MANUAL' : o.channel}
                        </Badge>
                      )}
                    </td>
                    <td>
                      <p className="font-medium">{o.customerName}</p>
                      <p className="text-xs text-ink-500 tnum">{o.phone}</p>
                    </td>
                    <td className="tnum">{o.items.reduce((s, i) => s + i.qty, 0)}</td>
                    <td className="font-semibold tnum">{money(o.total)}</td>
                    <td>
                      <PayStatusBadge s={o.paymentStatus} />
                      <p className="mt-0.5 text-[11px] text-ink-500">{PAYMENT_LABEL[o.paymentMethod]}</p>
                    </td>
                    <td>
                      <OrderStatusBadge s={o.status} />
                    </td>
                    <td className="whitespace-nowrap text-ink-500">{dt(o.createdAt)}</td>
                  </ClickRow>
                ))}
              </tbody>
            </table>
          </div>
          {!orders.length && <Empty title="No orders found">Try a different filter or search.</Empty>}
          {pages > 1 && (
            <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-sm">
              <span className="text-ink-500 tnum">
                Page {page} of {pages}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <Link href={qs({ page: String(page - 1) })} className="btn btn-outline btn-sm">
                    Previous
                  </Link>
                )}
                {page < pages && (
                  <Link href={qs({ page: String(page + 1) })} className="btn btn-outline btn-sm">
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>

        {selected && (
          <aside className="card order-1 h-fit space-y-5 p-5 xl:sticky xl:top-20 xl:order-2">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-bold tnum">{selected.number}</p>
                <p className="text-xs text-ink-500">
                  {dt(selected.createdAt)} ·{' '}
                  {selected.source === 'ADMIN'
                    ? `Manual order (${selected.channel.toLowerCase()})${selected.createdBy ? ` by ${selected.createdBy.name}` : ''}`
                    : 'Storefront'}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <OrderStatusBadge s={selected.status} />
                <PayStatusBadge s={selected.paymentStatus} />
              </div>
              <Link href={qs({ id: '' })} className="text-ink-400 hover:text-ink-700" aria-label="Close panel">
                ✕
              </Link>
            </div>
            <div className="grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-1">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-400">Customer</p>
                <p className="font-semibold">{selected.customerName}</p>
                <a href={`tel:${selected.phone}`} className="tnum text-brand-700">
                  {selected.phone}
                </a>
                {selected.email && <p className="text-ink-500">{selected.email}</p>}
                <p className="mt-1 text-ink-600">{[selected.address, selected.area, selected.district].filter(Boolean).join(', ')}</p>
                {selected.notes && <p className="mt-1 rounded-lg bg-sun-100/60 px-2.5 py-1.5 text-ink-700">“{selected.notes}”</p>}
              </div>
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-400">Payment</p>
                <p className="font-semibold">{PAYMENT_LABEL[selected.paymentMethod]}</p>
                {selected.trxId && (
                  <p className="text-ink-600">
                    TrxID: <span className="select-all font-semibold tnum">{selected.trxId}</span>
                  </p>
                )}
                {selected.senderNumber && (
                  <p className="text-ink-600">
                    From: <span className="tnum">{selected.senderNumber}</span>
                  </p>
                )}
                {selected.gatewayRef && (
                  <p className="text-ink-600">
                    Ref: <span className="tnum">{selected.gatewayRef}</span>
                  </p>
                )}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-400">Items</p>
              <ul className="divide-y divide-ink-100">
                {selected.items.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-2.5 text-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={i.image || '/placeholder.svg'} alt="" className="h-11 w-11 rounded-lg bg-brand-50 object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{i.name}</p>
                      <p className="text-xs text-ink-500 tnum">
                        {i.variantName && `${i.variantName} · `}
                        {money(i.unitPrice)} × {i.qty}
                      </p>
                    </div>
                    <span className="font-semibold tnum">{money(i.unitPrice * i.qty)}</span>
                  </li>
                ))}
              </ul>
              <dl className="mt-2 space-y-1 border-t border-ink-100 pt-3 text-sm tnum">
                <div className="flex justify-between">
                  <dt className="text-ink-500">Subtotal</dt>
                  <dd>{money(selected.subtotal)}</dd>
                </div>
                {selected.discount > 0 && (
                  <div className="flex justify-between">
                    <dt className="text-ink-500">
                      Discount{selected.couponCode ? ` (${selected.couponCode})` : ''}
                    </dt>
                    <dd>-{money(selected.discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-ink-500">
                    Delivery{selected.shippingDiscount > 0 ? ` (coupon -${money(selected.shippingDiscount)})` : ''}
                  </dt>
                  <dd>{money(selected.shippingFee)}</dd>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <dt>Total</dt>
                  <dd>{money(selected.total)}</dd>
                </div>
              </dl>
            </div>
            <OrderActions
              key={selected.id}
              id={selected.id}
              number={selected.number}
              status={selected.status}
              paymentMethod={selected.paymentMethod}
              paymentStatus={selected.paymentStatus}
              courier={selected.courier}
              consignmentId={selected.consignmentId}
              courierStatus={selected.courierStatus}
              couriers={couriers}
              subtotal={selected.subtotal}
              shippingFee={selected.shippingFee}
              discount={selected.discount}
              total={selected.total}
              catalogVariants={catalogVariants}
              items={selected.items.map((i) => ({
                productId: i.productId,
                variantId: i.variantId,
                name: i.name,
                variantName: i.variantName ?? '',
                sku: i.sku ?? '',
                image: i.image ?? '',
                qty: i.qty,
                unitPrice: i.unitPrice,
                unitCost: i.unitCost ?? 0,
              }))}
              customer={{
                name: selected.customerName,
                phone: selected.phone,
                address: selected.address,
                area: selected.area,
                district: selected.district,
                notes: selected.notes,
              }}
              perms={{
                edit: can(u, 'orders.edit'),
                cancel: can(u, 'orders.cancel'),
                verify: can(u, 'orders.verify_payment'),
                courier: can(u, 'orders.courier'),
                delete: can(u, 'orders.delete'),
              }}
            />
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-400">Timeline</p>
              <ol className="space-y-3 border-l-2 border-brand-100 pl-4">
                {selected.events.map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-500" />
                    <p className={e.type === 'NOTE' ? 'rounded-lg bg-ink-50 px-2.5 py-1.5' : ''}>{e.message}</p>
                    <p className="text-xs text-ink-400">
                      {dt(e.createdAt)}
                      {e.user ? ` · ${e.user.name}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          </aside>
        )}
      </div>
      <BulkBar />
    </>
  );
}
