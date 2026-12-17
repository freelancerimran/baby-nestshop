import { requirePage } from '@/lib/auth';
import { PageHead } from '@/components/admin/ui';
import { ShipmentForm } from '@/components/admin/ShipmentForm';
import { inputDate } from '@/lib/dates';

export const metadata = { title: 'New shipment' };

export default async function NewShipment() {
  await requirePage('shipments.manage');
  return (
    <>
      <PageHead title="New shipment" sub="Receiving a shipment automatically increases stock and updates each variant’s average cost." />
      <ShipmentForm initial={{ ref: '', supplier: '', source: '', date: inputDate(new Date()), status: 'DRAFT', shippingCost: 0, otherCost: 0, notes: '', items: [] }} />
    </>
  );
}
