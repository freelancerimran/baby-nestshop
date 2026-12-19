'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, RefreshCw, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { addNote, bookCourier, changePaymentStatus, clearCourierBooking, syncCourier, updateOrderDetails, updateOrderStatus, verifyPayment } from '@/actions/orders';
import { DISTRICTS } from '@/lib/bd';

type P = {
  id: string; status: string; paymentMethod: string; paymentStatus: string; courier: string; consignmentId: string; number?: string; courierStatus: string;
  customer: { name: string; phone: string; address: string; area: string; district: string; notes: string };
  couriers: string[]; perms: { edit: boolean; cancel: boolean; verify: boolean; courier: boolean; delete?: boolean };
};
const FLOW = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const PAY_LABEL: Record<string, string> = { UNPAID: 'Unpaid', PENDING_VERIFICATION: 'Verification pending', PAID: 'Paid', FAILED: 'Failed / not received', REFUNDED: 'Refunded' };

export function OrderActions(p: P) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [prov, setProv] = useState(p.couriers[0] ?? '');
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState(p.customer);
  const closed = ['CANCELLED', 'RETURNED'].includes(p.status);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setErr('');
    start(async () => { const r = await fn(); if (!r.ok) setErr(r.error || 'Failed'); else { after?.(); router.refresh(); } });
  };
  const next = FLOW[FLOW.indexOf(p.status) + 1];

  return (
    <div className="space-y-5">
      {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}

      {p.paymentStatus === 'PENDING_VERIFICATION' && p.perms.verify && !closed && (
        <div className="rounded-2xl bg-sun-100 p-4">
          <p className="mb-3 text-sm font-semibold text-amber-900">Payment needs verification</p>
          <div className="flex gap-2">
            <button disabled={pending} onClick={() => run(() => verifyPayment(p.id, true))} className="btn btn-sm bg-sage-600 text-white hover:bg-sage-700"><Check size={15} /> Payment received</button>
            <button disabled={pending} onClick={() => run(() => verifyPayment(p.id, false))} className="btn btn-outline btn-sm"><X size={15} /> Not received</button>
          </div>
        </div>
      )}

      {p.perms.verify && (
        <div className="rounded-2xl border border-ink-200 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Payment</p>
            <span className="text-xs text-ink-500">Now: <b className="text-ink-800">{PAY_LABEL[p.paymentStatus] ?? p.paymentStatus}</b></span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {p.paymentStatus !== 'PAID' && (
              <button disabled={pending} onClick={() => run(() => changePaymentStatus(p.id, 'PAID'))} className="btn btn-sm bg-sage-600 text-white hover:bg-sage-700"><Check size={15} /> Mark as Paid</button>
            )}
            <select aria-label="Change payment status" value={p.paymentStatus} disabled={pending}
              onChange={(e) => { const v = e.target.value; if (v === 'REFUNDED' && !confirm('Mark this order as refunded?')) return; run(() => changePaymentStatus(p.id, v)); }}
              className="input w-auto py-1.5 text-[13px]">
              {Object.entries(PAY_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <p className="help mt-2">Wrong click? You can change the payment status back at any time — every change is saved in the timeline.</p>
        </div>
      )}

      {p.perms.edit && !closed && (
        <div className="flex flex-wrap items-center gap-2">
          {next && <button disabled={pending} onClick={() => run(() => updateOrderStatus(p.id, next))} className="btn btn-primary btn-sm">{pending && <Loader2 size={14} className="animate-spin" />} Mark as {label(next)}</button>}
          <select aria-label="Change status" value={p.status} disabled={pending} onChange={(e) => run(() => updateOrderStatus(p.id, e.target.value))} className="input w-auto py-1.5 text-[13px]">
            {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', ...(p.perms.cancel ? ['CANCELLED', 'RETURNED'] : [])].map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
          <button onClick={() => setEdit(true)} className="btn btn-outline btn-sm">Edit details</button>
        </div>
      )}

      {p.perms.courier && !closed && (
        <div className="rounded-2xl border border-ink-200 p-4">
          <p className="mb-2 text-sm font-semibold">Courier</p>
          {p.consignmentId ? (
            <div className="space-y-2 text-sm">
              <p><span className="font-semibold">{label(p.courier)}</span> · <span className="tnum">{p.consignmentId}</span></p>
              <p className="text-ink-500">Last status: {p.courierStatus || '—'}</p>
              <div className="flex gap-2">
                <button disabled={pending} onClick={() => run(() => syncCourier(p.id))} className="btn btn-outline btn-sm"><RefreshCw size={14} /> Sync status</button>
                <button disabled={pending} onClick={() => confirm('Unlink this booking from the order? (Cancel the parcel in the courier portal separately.)') && run(() => clearCourierBooking(p.id))} className="btn btn-ghost btn-sm">Unlink</button>
              </div>
            </div>
          ) : p.couriers.length ? (
            <div className="flex gap-2">
              <select value={prov} onChange={(e) => setProv(e.target.value)} className="input w-auto py-1.5 text-[13px]">{p.couriers.map((c) => <option key={c} value={c}>{label(c)}</option>)}</select>
              <button disabled={pending || !prov} onClick={() => run(() => bookCourier(p.id, prov))} className="btn btn-dark btn-sm">{pending && <Loader2 size={14} className="animate-spin" />} Book parcel</button>
            </div>
          ) : <p className="text-sm text-ink-500">No courier enabled. Enable one in Settings → Couriers.</p>}
        </div>
      )}

      {p.perms.edit && (
        <form onSubmit={(e) => { e.preventDefault(); run(() => addNote(p.id, note), () => setNote('')); }} className="flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note (e.g. customer confirmed by phone)" className="input py-2 text-[13px]" />
          <button disabled={pending || !note.trim()} className="btn btn-outline btn-sm">Add</button>
        </form>
      )}

      <Modal open={edit} onClose={() => setEdit(false)} title="Edit delivery details" footer={<><button className="btn btn-outline" onClick={() => setEdit(false)}>Cancel</button><button disabled={pending} className="btn btn-primary" onClick={() => run(() => updateOrderDetails(p.id, { customerName: d.name, phone: d.phone, address: d.address, area: d.area, district: d.district, notes: d.notes }), () => setEdit(false))}>Save</button></>}>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Name</label><input className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></div>
          <div><label className="label">Phone</label><input className="input tnum" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} /></div>
          <div><label className="label">District</label><select className="input" value={d.district} onChange={(e) => setD({ ...d, district: e.target.value })}><option value="">—</option>{DISTRICTS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div><label className="label">Area / Thana</label><input className="input" value={d.area} onChange={(e) => setD({ ...d, area: e.target.value })} /></div>
          <div className="col-span-2"><label className="label">Address</label><textarea rows={2} className="input" value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} /></div>
          <div className="col-span-2"><label className="label">Customer note</label><input className="input" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} /></div>
        </div>
        <p className="help mt-3">Editing details does not change items or totals. To change items, cancel and create a new order.</p>
      </Modal>
    </div>
  );
}
