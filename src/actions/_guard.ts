import 'server-only';
import { revalidatePath } from 'next/cache';
import { requireAction, type SessionUser } from '@/lib/auth';
import type { Permission } from '@/lib/permissions';

export type Res<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

export function friendly(e: unknown): string {
  const err = e as { code?: string; message?: string; meta?: { target?: string[] | string } };
  if (err?.code === 'P2002') {
    const t = Array.isArray(err.meta?.target) ? err.meta?.target.join(', ') : String(err.meta?.target ?? 'value');
    return `That ${t.replace(/_key$/, '').replace(/^.*_/, '')} is already in use. Please choose another.`;
  }
  if (err?.code === 'P2003') return 'This item is used elsewhere and cannot be removed.';
  return err?.message || 'Something went wrong.';
}

export async function guard<T extends object>(perm: Permission | null, fn: (u: SessionUser) => Promise<T>): Promise<Res<T>> {
  try {
    const u = await requireAction(perm ?? 'orders.view');
    const data = await fn(u);
    revalidatePath('/', 'layout');
    return { ok: true, ...data };
  } catch (e) {
    console.error('[action]', e);
    return { ok: false, error: friendly(e) };
  }
}
