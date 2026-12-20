'use client';
import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const inputCls = 'w-full rounded-xl border border-ink-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100';

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1 block text-xs font-semibold text-ink-600">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}

export function Text({ label, value, onChange, hint, placeholder, max, className }: { label: string; value: string; onChange: (v: string) => void; hint?: string; placeholder?: string; max?: number; className?: string }) {
  return <Field label={label} hint={hint} className={className}><input className={inputCls} value={value} placeholder={placeholder} maxLength={max} onChange={(e) => onChange(e.target.value)} /></Field>;
}

export function Area({ label, value, onChange, rows = 3, hint, max, mono }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string; max?: number; mono?: boolean }) {
  return <Field label={label} hint={hint}><textarea className={cn(inputCls, mono && 'font-mono text-xs')} rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} /></Field>;
}

export function Num({ label, value, onChange, min, max, step, hint, className }: { label: string; value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; step?: number; hint?: string; className?: string }) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input className={cn(inputCls, 'tnum')} type="number" inputMode="decimal" value={value ?? ''} min={min} max={max} step={step}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1">
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition', checked ? 'bg-brand-600' : 'bg-ink-200')}>
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
      <span className="text-sm"><span className="font-medium">{label}</span>{hint && <span className="block text-[11px] text-ink-400">{hint}</span>}</span>
    </label>
  );
}

export function Select<T extends string>({ label, value, onChange, options, className }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  return (
    <Field label={label} className={className}>
      <select className={inputCls} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Color({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <Field label={label}>
      <span className="flex gap-2">
        <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} className="h-9 w-11 cursor-pointer rounded-lg border border-ink-200" />
        <input className={cn(inputCls, 'font-mono')} value={value} maxLength={9} onChange={(e) => onChange(e.target.value)} />
      </span>
    </Field>
  );
}

/** Upload through the existing /api/upload route (Supabase Storage / saveUpload). */
export async function uploadFile(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', 'landing');
  const r = await fetch('/api/upload', { method: 'POST', body: fd });
  const j: { url?: string; error?: string } = await r.json().catch(() => ({}));
  if (!r.ok || !j.url) throw new Error(j.error || 'Upload failed');
  return j.url;
}

function useUploader(onUrls: (urls: string[]) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const onPick = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setErr('');
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await uploadFile(f));
      onUrls(urls);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return { ref, busy, err, onPick };
}

/** Single image: upload, paste URL, or pick from product media. */
export function ImageInput({ label, value, onChange, media = [], hint }: { label: string; value: string; onChange: (v: string) => void; media?: string[]; hint?: string }) {
  const up = useUploader((u) => onChange(u[0] ?? ''));
  const [picker, setPicker] = useState(false);
  return (
    <Field label={label} hint={hint}>
      <span className="flex items-start gap-3">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-ink-300 bg-ink-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImagePlus size={18} className="text-ink-400" />}
        </span>
        <span className="min-w-0 flex-1 space-y-2">
          <input className={inputCls} placeholder="https://… or upload" value={value} onChange={(e) => onChange(e.target.value)} />
          <span className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline btn-sm" disabled={up.busy} onClick={() => up.ref.current?.click()}>{up.busy ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Upload</button>
            {!!media.length && <button type="button" className="btn btn-outline btn-sm" onClick={() => setPicker((x) => !x)}>Product media</button>}
            {value && <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange('')}><X size={14} /> Clear</button>}
          </span>
          {up.err && <span className="block text-xs text-red-600">{up.err}</span>}
        </span>
      </span>
      <input ref={up.ref} type="file" accept="image/*" hidden onChange={(e) => void up.onPick(e.target.files)} />
      {picker && (
        <span className="mt-2 grid grid-cols-6 gap-2 rounded-xl border border-ink-100 bg-ink-50 p-2">
          {media.map((m) => (
            <button key={m} type="button" onClick={() => { onChange(m); setPicker(false); }} className={cn('overflow-hidden rounded-lg border-2', m === value ? 'border-brand-600' : 'border-transparent')}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m} alt="" className="aspect-square w-full object-cover" />
            </button>
          ))}
        </span>
      )}
    </Field>
  );
}

/** Multiple images (gallery overrides, Messenger screenshots): multi-upload, paste URL, reorder, remove. */
export function ImageList({ label, value, onChange, media = [], max = 20, hint }: { label: string; value: string[]; onChange: (v: string[]) => void; media?: string[]; max?: number; hint?: string }) {
  const up = useUploader((u) => onChange([...value, ...u].slice(0, max)));
  const [url, setUrl] = useState('');
  const move = (i: number, d: number) => { const n = [...value]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <Field label={label} hint={hint}>
      <span className="grid grid-cols-4 gap-2 sm:grid-cols-6">
        {value.map((v, i) => (
          <span key={v + i} className="group relative overflow-hidden rounded-lg border border-ink-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={v} alt="" className="aspect-square w-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex justify-between bg-ink-900/60 p-0.5 opacity-0 transition group-hover:opacity-100">
              <button type="button" className="p-0.5 text-white" onClick={() => move(i, -1)} aria-label="Move left"><ArrowUp size={12} className="-rotate-90" /></button>
              <button type="button" className="p-0.5 text-white" onClick={() => onChange(value.filter((_, k) => k !== i))} aria-label="Remove"><Trash2 size={12} /></button>
              <button type="button" className="p-0.5 text-white" onClick={() => move(i, 1)} aria-label="Move right"><ArrowDown size={12} className="-rotate-90" /></button>
            </span>
          </span>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => up.ref.current?.click()} disabled={up.busy} className="flex aspect-square items-center justify-center rounded-lg border border-dashed border-ink-300 text-ink-400 hover:border-brand-500 hover:text-brand-600">
            {up.busy ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />}
          </button>
        )}
      </span>
      <span className="mt-2 flex gap-2">
        <input className={inputCls} placeholder="…or paste an image URL" value={url} onChange={(e) => setUrl(e.target.value)} />
        <button type="button" className="btn btn-outline btn-sm" onClick={() => { if (url.trim()) { onChange([...value, url.trim()].slice(0, max)); setUrl(''); } }}>Add</button>
      </span>
      {!!media.length && (
        <span className="mt-2 flex flex-wrap gap-1.5">
          <span className="w-full text-[11px] text-ink-400">Product media (click to add)</span>
          {media.filter((m) => !value.includes(m)).map((m) => (
            <button key={m} type="button" onClick={() => onChange([...value, m].slice(0, max))} className="h-10 w-10 overflow-hidden rounded-md border border-ink-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </span>
      )}
      {up.err && <span className="mt-1 block text-xs text-red-600">{up.err}</span>}
      <input ref={up.ref} type="file" accept="image/*" multiple hidden onChange={(e) => void up.onPick(e.target.files)} />
    </Field>
  );
}

/** Generic repeatable list with add / remove / reorder. */
export function ListEditor<T>({ label, items, onChange, make, render, max = 40, addLabel = 'Add item' }: {
  label: string; items: T[]; onChange: (v: T[]) => void; make: () => T; render: (item: T, set: (next: T) => void, i: number) => React.ReactNode; max?: number; addLabel?: string;
}) {
  const move = (i: number, d: number) => { const n = [...items]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-ink-600">{label}</p>
      <div className="space-y-2">
        {items.map((it, i) => (
          <div key={i} className="rounded-xl border border-ink-200 bg-ink-50/50 p-3">
            <div className="mb-2 flex items-center gap-1">
              <span className="text-[11px] font-bold text-ink-400 tnum">#{i + 1}</span>
              <span className="ml-auto flex gap-1">
                <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={14} /></button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={14} /></button>
                <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={() => onChange(items.filter((_, k) => k !== i))} aria-label="Remove"><Trash2 size={14} /></button>
              </span>
            </div>
            {render(it, (next) => onChange(items.map((x, k) => (k === i ? next : x))), i)}
          </div>
        ))}
      </div>
      {items.length < max && <button type="button" className="btn btn-outline btn-sm mt-2" onClick={() => onChange([...items, make()])}><Plus size={14} /> {addLabel}</button>}
    </div>
  );
}
