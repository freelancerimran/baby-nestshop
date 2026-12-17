'use client';
import { useRef, useState } from 'react';
import { ImagePlus, Loader2, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Direct upload from the device: click, or drag & drop. First image is the main one. Reorder with the arrows. */
export function ImageUploader({ value, onChange, folder = 'misc', max = 1, label, hint, square = true }: {
  value: string[]; onChange: (v: string[]) => void; folder?: string; max?: number; label?: string; hint?: string; square?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);

  async function upload(files: FileList | File[]) {
    const list = Array.from(files).slice(0, Math.max(0, max - value.length));
    if (!list.length) { if (max > 1) setErr(`You can upload up to ${max} images.`); return; }
    setBusy(true); setErr('');
    const urls: string[] = [];
    for (const f of list) {
      const fd = new FormData(); fd.append('file', f); fd.append('folder', folder);
      try {
        const res = await fetch('/api/upload', { method: 'POST', body: fd });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || 'Upload failed');
        urls.push(j.url);
      } catch (e) { setErr((e as Error).message); }
    }
    setBusy(false);
    if (urls.length) onChange(max === 1 ? urls.slice(0, 1) : [...value, ...urls]);
  }
  const move = (i: number, d: number) => {
    const next = [...value]; const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]]; onChange(next);
  };

  return (
    <div>
      {label && <span className="label">{label}</span>}
      <div className="flex flex-wrap gap-3">
        {value.map((u, i) => (
          <div key={u + i} className={cn('group relative overflow-hidden rounded-xl border border-ink-200 bg-ink-50', square ? 'h-24 w-24' : 'h-24 w-40')}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" />
            {i === 0 && max > 1 && <span className="absolute left-1 top-1 rounded bg-ink-900/80 px-1.5 text-[10px] font-semibold text-white">Main</span>}
            <button type="button" onClick={() => onChange(value.filter((_, k) => k !== i))} className="absolute right-1 top-1 rounded-full bg-white/95 p-1 text-ink-700 shadow hover:text-red-600" aria-label="Remove image"><X size={13} /></button>
            {max > 1 && value.length > 1 && (
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-ink-900/60 to-transparent p-1 text-white opacity-0 transition group-hover:opacity-100">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="disabled:opacity-30" aria-label="Move left"><ChevronLeft size={16} /></button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="disabled:opacity-30" aria-label="Move right"><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
        ))}
        {value.length < max && (
          <button
            type="button" onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}
            className={cn('flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed text-xs font-medium text-ink-500 transition hover:border-brand-400 hover:text-brand-700', over ? 'border-brand-500 bg-brand-50' : 'border-ink-200', square ? 'h-24 w-24' : 'h-24 w-40')}
          >
            {busy ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
            <span>{busy ? 'Uploading…' : 'Upload'}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml" multiple={max > 1} hidden
        onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ''; }} />
      <p className="help">{hint ?? 'Click or drag & drop from your computer. JPG, PNG, WebP up to 5 MB.'}</p>
      {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
    </div>
  );
}
