'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { Toggle, Badge } from '@/components/ui/bits';
import { deletePage, savePage } from '@/actions/content';
import { cn } from '@/lib/utils';

type PageRow = { id?: string; slug: string; title: string; content: string; published: boolean };
const CORE = ['privacy-policy', 'terms-and-conditions', 'cancellation-refund-policy'];

export function PagesEditor({ pages }: { pages: PageRow[] }) {
  const router = useRouter();
  const [sel, setSel] = useState<PageRow | null>(pages[0] ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);

  async function save() {
    if (!sel) return;
    setBusy(true); setMsg(null);
    const r = await savePage(sel);
    setBusy(false);
    setMsg(r.ok ? { ok: true, t: 'Saved' } : { ok: false, t: r.error });
    if (r.ok) router.refresh();
  }
  async function remove() {
    if (!sel?.id || !confirm(`Delete “${sel.title}”?`)) return;
    const r = await deletePage(sel.id);
    if (!r.ok) return setMsg({ ok: false, t: r.error });
    setSel(null); router.refresh();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <aside className="card h-fit p-2">
        <ul>
          {pages.map((p) => (
            <li key={p.id}><button onClick={() => { setSel(p); setMsg(null); }} className={cn('flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium', sel?.id === p.id ? 'bg-brand-50 text-brand-800' : 'hover:bg-ink-50')}>{p.title}{!p.published && <Badge tone="gray">Hidden</Badge>}</button></li>
          ))}
        </ul>
        <button className="btn btn-soft btn-sm mt-2 w-full" onClick={() => { setMsg(null); setSel({ slug: '', title: '', content: '', published: true }); }}><Plus size={15} /> New page</button>
      </aside>
      {sel ? (
        <section className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label">Title</label><input className="input" value={sel.title} onChange={(e) => setSel({ ...sel, title: e.target.value })} /></div>
            <div><label className="label">URL</label>{sel.id ? <p className="input bg-ink-50 text-ink-500">{CORE.includes(sel.slug) ? `/${sel.slug}` : `/pages/${sel.slug}`}</p> : <input className="input" placeholder="auto from title → /pages/your-slug" value={sel.slug} onChange={(e) => setSel({ ...sel, slug: e.target.value })} />}</div>
          </div>
          <div>
            <label className="label">Content</label>
            <textarea rows={22} className="input font-mono text-[13px] leading-6" value={sel.content} onChange={(e) => setSel({ ...sel, content: e.target.value })} />
            <p className="help">Formatting: <code>## Heading</code>, <code>### Sub-heading</code>, <code>- bullet</code>, <code>1. numbered</code>, <code>**bold**</code>, <code>[link text](https://…)</code>. Blank line = new paragraph.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Toggle checked={sel.published} onChange={(v) => setSel({ ...sel, published: v })} label="Published" />
            {msg && <span role="status" className={cn('text-sm font-medium', msg.ok ? 'text-sage-700' : 'text-red-600')}>{msg.t}</span>}
            <div className="ml-auto flex gap-2">
              {sel.id && !CORE.includes(sel.slug) && <button className="btn btn-ghost text-red-600" onClick={remove}><Trash2 size={16} /> Delete</button>}
              <button className="btn btn-primary" disabled={busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Save page</button>
            </div>
          </div>
        </section>
      ) : <section className="card p-10 text-center text-ink-500">Select a page to edit.</section>}
    </div>
  );
}
