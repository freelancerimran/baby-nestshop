'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, Check, Loader2, Plus, Trash2 } from 'lucide-react';
import { ImageUploader } from '@/components/ui/ImageUploader';
import { Toggle } from '@/components/ui/bits';
import { saveSetting } from '@/actions/content';
import type { Field, Section } from '@/lib/setting-schemas';
import { cn } from '@/lib/utils';

type Obj = Record<string, any>;
const getPath = (o: Obj, p: string) => p.split('.').reduce<any>((a, k) => (a == null ? a : a[k]), o);
function setPath(o: Obj, p: string, v: unknown): Obj {
  const [h, ...rest] = p.split('.');
  return { ...o, [h]: rest.length ? setPath(o?.[h] ?? {}, rest.join('.'), v) : v };
}

function FieldInput({ f, value, onChange }: { f: Field; value: any; onChange: (v: any) => void }) {
  if (f.type === 'toggle') return <Toggle checked={!!value} onChange={onChange} label={f.label} />;
  if (f.type === 'image') return <ImageUploader label={f.label} value={value ? [value] : []} onChange={(v) => onChange(v[0] ?? '')} folder="site" hint={f.help} />;
  if (f.type === 'list') {
    const list: Obj[] = Array.isArray(value) ? value : [];
    const move = (i: number, d: number) => { const n = [...list]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
    const blank = Object.fromEntries((f.itemFields ?? []).map((x) => [x.path, x.type === 'number' ? 5 : x.type === 'select' ? x.options?.[0]?.value ?? '' : '']));
    return (
      <div>
        <span className="label">{f.label}</span>
        <div className="space-y-3">
          {list.map((it, i) => (
            <div key={i} className="rounded-2xl border border-ink-200 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {(f.itemFields ?? []).map((sf) => (
                  <div key={sf.path} className={sf.half ? '' : 'sm:col-span-2'}><FieldInput f={sf} value={it[sf.path]} onChange={(v) => onChange(list.map((x, k) => (k === i ? { ...x, [sf.path]: sf.type === 'number' ? Number(v) : v } : x)))} /></div>
                ))}
              </div>
              <div className="mt-3 flex justify-end gap-1">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp size={15} /></button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move down"><ArrowDown size={15} /></button>
                <button type="button" className="btn btn-ghost btn-sm text-red-600" onClick={() => onChange(list.filter((_, k) => k !== i))} aria-label="Remove"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-soft btn-sm mt-3" onClick={() => onChange([...list, blank])}><Plus size={15} /> Add {f.itemLabel ?? 'item'}</button>
      </div>
    );
  }
  return (
    <div>
      <label className="label">{f.label}</label>
      {f.type === 'textarea' ? <textarea rows={3} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} />
        : f.type === 'select' ? <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : <input type={f.type === 'number' ? 'number' : f.type === 'password' ? 'password' : 'text'} autoComplete="off" className={cn('input', f.type === 'number' && 'tnum')} value={value ?? ''} placeholder={f.placeholder}
            onChange={(e) => onChange(f.type === 'number' ? (e.target.value === '' ? 0 : Number(e.target.value)) : e.target.value)} />}
      {f.help && <p className="help">{f.help}</p>}
    </div>
  );
}

export function SettingsForm({ settingKey, initial, sections, canSave = true }: { settingKey: string; initial: Obj; sections: Section[]; canSave?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState<Obj>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true); setMsg(null);
    const r = await saveSetting(settingKey, v);
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: 'Saved' } : { ok: false, text: r.error });
    if (r.ok) router.refresh();
  }
  return (
    <div className="space-y-6">
      {sections.map((s) => (
        <section key={s.title} className="card p-5 sm:p-6">
          <h2 className="font-semibold">{s.title}</h2>
          {s.description && <p className="mt-1 text-sm text-ink-500">{s.description}</p>}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {s.fields.map((f) => (
              <div key={f.path} className={cn(!f.half && 'sm:col-span-2', f.type === 'toggle' && 'self-center')}>
                <FieldInput f={f} value={getPath(v, f.path)} onChange={(x) => setV((cur) => setPath(cur, f.path, x))} />
              </div>
            ))}
          </div>
        </section>
      ))}
      <div className="sticky bottom-4 z-10 flex items-center justify-end gap-3 rounded-2xl border border-ink-200 bg-white/95 p-3 shadow-pop backdrop-blur">
        {msg && <span role="status" className={cn('mr-auto flex items-center gap-1.5 text-sm font-medium', msg.ok ? 'text-sage-700' : 'text-red-600')}>{msg.ok && <Check size={16} />}{msg.text}</span>}
        <button onClick={save} disabled={busy || !canSave} className="btn btn-primary">{busy && <Loader2 size={16} className="animate-spin" />} Save settings</button>
      </div>
    </div>
  );
}
