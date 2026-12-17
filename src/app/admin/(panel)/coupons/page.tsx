import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { CouponManager, type CouponRow } from '@/components/admin/CouponManager';

export const metadata = { title: 'Coupons' };
export const dynamic = 'force-dynamic';

export default async function CouponsPage() {
  await requirePage('coupons.manage');
  const [coupons, products, categories, brands, usage] = await Promise.all([
    db.coupon.findMany({ orderBy: { createdAt: 'desc' } }),
    db.product.findMany({ where: { status: { not: 'ARCHIVED' } }, select: { id: true, name: true }, orderBy: { name: 'asc' }, take: 1000 }),
    db.category.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    db.brand.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    db.order.groupBy({ by: ['couponCode'], where: { couponCode: { not: '' }, status: { notIn: ['CANCELLED', 'RETURNED'] } }, _count: true, _sum: { discount: true, shippingDiscount: true } }),
  ]);
  const u = new Map(usage.map((x) => [x.couponCode, { used: x._count, given: (x._sum.discount ?? 0) + (x._sum.shippingDiscount ?? 0) }]));
  const rows: CouponRow[] = coupons.map((c) => ({
    id: c.id, code: c.code, title: c.title, type: c.type, value: c.value, maxDiscount: c.maxDiscount, minSubtotal: c.minSubtotal, scope: c.scope, targetIds: c.targetIds,
    startsAt: c.startsAt ? c.startsAt.toISOString() : '', endsAt: c.endsAt ? c.endsAt.toISOString() : '', usageLimit: c.usageLimit, perCustomerLimit: c.perCustomerLimit,
    firstOrderOnly: c.firstOrderOnly, showOnStore: c.showOnStore, active: c.active, used: u.get(c.code)?.used ?? 0, given: u.get(c.code)?.given ?? 0,
  }));
  return (
    <>
      <PageHead title="Coupons" sub="Discount codes for the whole store, specific products, categories or sub-brands — or for delivery." />
      <CouponManager rows={rows} products={products} categories={categories} brands={brands} />
    </>
  );
}
