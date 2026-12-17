'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, RefreshCw } from 'lucide-react';
import { syncAllCouriers } from '@/actions/orders';

export function SyncAllButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState('');
  return (
    <div className="flex items-center gap-2">
      {msg && <span className="hidden text-xs text-ink-500 md:inline" aria-live="polite">{msg}</span>}
      <button disabled={pending} title="Check every shipped parcel with its courier now" className="btn btn-outline"
        onClick={() => start(async () => { setMsg(''); const r = await syncAllCouriers(); setMsg(r.ok ? (r as { summary?: string }).summary || 'Done' : r.error || 'Sync failed'); router.refresh(); })}>
        {pending ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />} Sync couriers
      </button>
    </div>
  );
}
