import 'server-only';
import { db } from './db';
import { changeOrderStatus } from './orders';
import { trackParcel } from './couriers';

/**
 * Pulls the latest status of every booked, still-open parcel from its courier and updates the order:
 *  - courier says delivered -> order DELIVERED (COD orders become PAID automatically)
 *  - courier says returned / cancelled -> order RETURNED (stock goes back)
 * Used by the scheduled job (/api/cron/courier-sync) and the "Sync all shipped parcels" button.
 * One failing parcel never stops the others.
 */
export async function syncShippedOrders(limit = 100) {
  const orders = await db.order.findMany({
    where: { status: 'SHIPPED', consignmentId: { not: '' }, courier: { not: 'NONE' } },
    orderBy: { updatedAt: 'asc' }, take: limit,
  });
  const r = { checked: 0, delivered: 0, returned: 0, failed: 0, errors: [] as string[] };
  for (const o of orders) {
    r.checked++;
    try {
      const t = await trackParcel(o);
      if (t.status !== o.courierStatus) {
        await db.order.update({ where: { id: o.id }, data: { courierStatus: t.status } });
        await db.orderEvent.create({ data: { orderId: o.id, type: 'COURIER', message: `Courier status (auto): ${t.status}` } });
      } else {
        await db.order.update({ where: { id: o.id }, data: { updatedAt: new Date() } }); // rotate: least-recently-checked first next run
      }
      if (t.mapped) {
        await changeOrderStatus(o.id, t.mapped, null);
        if (t.mapped === 'DELIVERED') r.delivered++; else r.returned++;
      }
    } catch (e) {
      r.failed++; r.errors.push(`${o.number}: ${(e as Error).message}`);
    }
  }
  return r;
}
