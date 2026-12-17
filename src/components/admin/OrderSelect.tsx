'use client';
import { useSyncExternalStore } from 'react';
import { Printer, X } from 'lucide-react';

const MAX = 60;
let selected: string[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const getSnapshot = () => selected;
const getServerSnapshot = () => [] as string[];
const useSelected = () => useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

function setIds(next: string[]) { selected = next.slice(0, MAX); emit(); }
function toggle(id: string) { setIds(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]); }

const box = 'h-4 w-4 cursor-pointer rounded border-ink-300 accent-brand-600';

export function RowCheck({ id }: { id: string }) {
  const sel = useSelected();
  return (
    <td className="w-10 pl-4" onClick={(e) => e.stopPropagation()}>
      <input type="checkbox" className={box} checked={sel.includes(id)} onChange={() => toggle(id)} aria-label="Select order" />
    </td>
  );
}

export function HeadCheck({ ids }: { ids: string[] }) {
  const sel = useSelected();
  const all = ids.length > 0 && ids.every((i) => sel.includes(i));
  return (
    <th className="w-10 pl-4" onClick={(e) => e.stopPropagation()}>
      <input
        type="checkbox" className={box} checked={all} aria-label="Select all on this page"
        onChange={() => setIds(all ? selected.filter((x) => !ids.includes(x)) : Array.from(new Set([...selected, ...ids])))}
      />
    </th>
  );
}

export function BulkBar() {
  const sel = useSelected();
  if (!sel.length) return null;
  return (
    <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-800 px-4 py-2.5 text-sm text-white shadow-xl">
        <span className="font-semibold">{sel.length} selected{sel.length >= MAX ? ' (max)' : ''}</span>
        <button type="button" onClick={() => window.open(`/admin/print?ids=${sel.join(',')}&auto=1`, '_blank')} className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-3 py-1.5 font-semibold hover:bg-brand-600">
          <Printer className="h-4 w-4" /> Print invoices
        </button>
        <button type="button" onClick={() => setIds([])} className="inline-flex items-center gap-1 rounded-xl px-2 py-1.5 text-white/80 hover:bg-white/10">
          <X className="h-4 w-4" /> Clear
        </button>
      </div>
    </div>
  );
}
