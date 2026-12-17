'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { adjustStock } from '@/actions/stock';

const REASONS = ['Recount', 'Damaged', 'Lost / stolen', 'Returned to stock', 'Correction', 'Sample / gift', 'Other'];

export function AdjustStock({ variantId, title, stock }: { variantId: string; title: string; stock: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'add' | 'remove' | 'set'>('add');
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState('Recount');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const after = mode === 'add' ? stock + qty : mode === 'remove' ? stock - qty : qty;

  async function save() {
    setBusy(true); setErr('');
    const r = await adjustStock({ variantId, mode, qty, reason, note });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setOpen(false); setNote(''); setQty(1); router.refresh();
  }
  return (
    <>
      <button className="btn btn-outline btn-sm" onClick={() => setOpen(true)}>Adjust</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Adjust stock" width="max-w-md"
        footer={<><button className="btn btn-outline" onClick={() => setOpen(false)}>Cancel</button><button className="btn btn-primary" disabled={busy || after < 0} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Save adjustment</button></>}>
        <p className="mb-4 text-sm"><span className="font-semibold">{title}</span> · currently <span className="font-bold tnum">{stock}</span> in stock</p>
        <div className="space-y-4">
          {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-ink-100 p-1 text-sm font-medium">
            {([['add', 'Add'], ['remove', 'Remove'], ['set', 'Set to']] as const).map(([m, l]) => <button key={m} type="button" onClick={() => setMode(m)} className={`rounded-lg py-1.5 ${mode === m ? 'bg-white shadow-sm' : 'text-ink-600'}`}>{l}</button>)}
          </div>
          <div><label className="label">Quantity</label><input type="number" min={0} className="input tnum" value={qty} onChange={(e) => setQty(Math.max(0, Math.round(Number(e.target.value) || 0)))} /><p className={`help tnum ${after < 0 ? '!text-red-600' : ''}`}>New stock level: <strong>{after}</strong></p></div>
          <div><label className="label">Reason</label><select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
          <div><label className="label">Note {reason === 'Other' ? '*' : '(optional)'}</label><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add details for the audit log" /></div>
        </div>
      </Modal>
    </>
  );
}
