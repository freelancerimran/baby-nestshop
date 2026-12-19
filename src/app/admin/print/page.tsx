import { db } from '@/lib/db';
import { requirePage } from '@/lib/auth';
import PrintClient from './PrintClient';

export const dynamic = 'force-dynamic';

export default async function AdminPrintPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string }>;
}) {
  await requirePage('orders.view');
  const sp = await searchParams;
  const ids = (sp.ids || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const orders = ids.length
    ? await db.order.findMany({
        where: { id: { in: ids } },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
      })
    : [];

  return <PrintClient orders={JSON.parse(JSON.stringify(orders))} />;
}
