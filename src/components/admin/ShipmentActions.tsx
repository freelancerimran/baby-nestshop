'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PackageCheck } from 'lucide-react';
import { cancelShipment, deleteShipment, receiveShipment } from '@/actions/shipments';

export function ShipmentActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<{ ok: boolean; error?: string }>, to?: string) => {
    setBusy(true); const r = await fn(); setBusy(false);
    if (!r.ok) return alert(r.error);
    if (to) router.push(to); else router.refresh();
  };
  return (
    <>
      <button disabled={busy} className="btn btn-primary btn-sm" onClick={() => confirm('Mark as received and add these quantities to stock?') && run(() => receiveShipment(id))}><PackageCheck size={15} /> Receive now</button>
      <button disabled={busy} className="btn btn-outline btn-sm" onClick={() => confirm('Cancel this shipment?') && run(() => cancelShipment(id))}>Cancel shipment</button>
      {status === 'DRAFT' && <button disabled={busy} className="btn btn-ghost btn-sm text-red-600" onClick={() => confirm('Delete this draft?') && run(() => deleteShipment(id), '/admin/shipments')}>Delete</button>}
    </>
  );
}
