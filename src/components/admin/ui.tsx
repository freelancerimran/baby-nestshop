import Link from 'next/link';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function PageHead({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight">{title}</h1>{sub && <p className="mt-1 text-sm text-ink-500">{sub}</p>}</div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, tone, delta }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'brand' | 'green' | 'amber' | 'red'; delta?: number }) {
  const dot = { brand: 'bg-brand-500', green: 'bg-sage-500', amber: 'bg-sun-500', red: 'bg-red-500' }[tone ?? 'brand'];
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-ink-500"><span className={cn('h-2 w-2 rounded-full', dot)} />{label}</div>
      <p className="mt-2 text-3xl font-bold tracking-tight tnum">{value}</p>
      <div className="mt-1 flex items-center gap-2 text-xs text-ink-500">
        {delta !== undefined && Number.isFinite(delta) && (
          <span className={cn('inline-flex items-center gap-0.5 font-semibold tnum', delta >= 0 ? 'text-sage-700' : 'text-red-600')}>{delta >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}{Math.abs(delta).toFixed(1)}%</span>
        )}
        {sub}
      </div>
    </div>
  );
}

export function BarList({ rows, format, tone = 'bg-brand-500' }: { rows: { label: string; value: number; hint?: string }[]; format: (n: number) => string; tone?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-500">No data in this period.</p>;
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate font-medium">{r.label}</span><span className="shrink-0 tnum text-ink-600">{format(r.value)}{r.hint && <span className="ml-2 text-xs text-ink-400">{r.hint}</span>}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-ink-100"><div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.max(3, (r.value / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

export function TabLinks({ items }: { items: { href: string; label: string; count?: number; active: boolean }[] }) {
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl bg-ink-100/70 p-1 scrollbar-thin" role="tablist">
      {items.map((t) => (
        <Link key={t.href} href={t.href} role="tab" aria-selected={t.active} className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm font-medium transition', t.active ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900')}>
          {t.label}{t.count !== undefined && <span className="text-xs text-ink-400 tnum">{t.count}</span>}
        </Link>
      ))}
    </div>
  );
}
