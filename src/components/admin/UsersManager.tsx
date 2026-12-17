'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Pencil, Plus } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Toggle, Badge } from '@/components/ui/bits';
import { saveUser } from '@/actions/users';
import { DEFAULT_PERMISSIONS, PERMISSIONS } from '@/lib/permissions';

type U = { id?: string; name: string; email: string; password: string; role: 'ADMIN' | 'MODERATOR' | 'STAFF'; permissions: string[]; active: boolean };
const blank: U = { name: '', email: '', password: '', role: 'STAFF', permissions: DEFAULT_PERMISSIONS.STAFF, active: true };

export function UsersManager({ users, meId }: { users: Omit<U, 'password'>[]; meId: string }) {
  const router = useRouter();
  const [cur, setCur] = useState<U | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const groups = [...new Set(PERMISSIONS.map((p) => p.group))];

  async function save() {
    if (!cur) return;
    setBusy(true); setErr('');
    const r = await saveUser(cur);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setCur(null); router.refresh();
  }
  const toggle = (k: string) => cur && setCur({ ...cur, permissions: cur.permissions.includes(k) ? cur.permissions.filter((x) => x !== k) : [...cur.permissions, k] });

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-500">Admins can do everything. Moderators and Staff start with sensible defaults, and you can fine-tune each person’s permissions.</p>
        <button className="btn btn-primary btn-sm shrink-0" onClick={() => { setErr(''); setCur(blank); }}><Plus size={16} /> Add team member</button>
      </div>
      <section className="card overflow-hidden"><table className="tbl">
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Permissions</th><th>Status</th><th /></tr></thead>
        <tbody>{users.map((u) => (
          <tr key={u.id}><td className="font-semibold">{u.name}{u.id === meId && <span className="ml-2 text-xs font-normal text-ink-400">(you)</span>}</td><td className="text-ink-600">{u.email}</td>
            <td><Badge tone={u.role === 'ADMIN' ? 'rose' : u.role === 'MODERATOR' ? 'violet' : 'gray'}>{u.role.charAt(0) + u.role.slice(1).toLowerCase()}</Badge></td>
            <td className="tnum text-ink-500">{u.role === 'ADMIN' ? 'All' : `${u.permissions.length} of ${PERMISSIONS.length}`}</td>
            <td><Badge tone={u.active ? 'green' : 'gray'}>{u.active ? 'Active' : 'Disabled'}</Badge></td>
            <td className="text-right"><button className="btn btn-ghost btn-sm" aria-label="Edit" onClick={() => { setErr(''); setCur({ ...u, password: '' }); }}><Pencil size={15} /></button></td></tr>
        ))}</tbody></table></section>
      <Modal open={!!cur} onClose={() => setCur(null)} title={cur?.id ? 'Edit team member' : 'Add team member'} width="max-w-2xl"
        footer={<><button className="btn btn-outline" onClick={() => setCur(null)}>Cancel</button><button className="btn btn-primary" disabled={busy} onClick={save}>{busy && <Loader2 size={16} className="animate-spin" />} Save</button></>}>
        {cur && (
          <div className="space-y-5">
            {err && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">{err}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Name</label><input className="input" value={cur.name} onChange={(e) => setCur({ ...cur, name: e.target.value })} /></div>
              <div><label className="label">Email</label><input type="email" className="input" value={cur.email} onChange={(e) => setCur({ ...cur, email: e.target.value })} /></div>
              <div><label className="label">{cur.id ? 'New password (optional)' : 'Password'}</label><input type="password" autoComplete="new-password" className="input" value={cur.password} onChange={(e) => setCur({ ...cur, password: e.target.value })} placeholder="min. 8 characters" /></div>
              <div><label className="label">Role</label>
                <select className="input" value={cur.role} disabled={cur.id === meId} onChange={(e) => { const role = e.target.value as U['role']; setCur({ ...cur, role, permissions: DEFAULT_PERMISSIONS[role] }); }}><option value="ADMIN">Admin (full access)</option><option value="MODERATOR">Moderator</option><option value="STAFF">Staff</option></select></div>
            </div>
            {cur.role !== 'ADMIN' && (
              <div>
                <span className="label">Permissions</span>
                <div className="space-y-4 rounded-2xl border border-ink-200 p-4">
                  {groups.map((g) => (
                    <div key={g}><p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-400">{g}</p>
                      <div className="grid gap-2 sm:grid-cols-2">{PERMISSIONS.filter((p) => p.group === g).map((p) => (
                        <label key={p.key} className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#BA3A5F]" checked={cur.permissions.includes(p.key)} onChange={() => toggle(p.key)} />{p.label}</label>
                      ))}</div></div>
                  ))}
                </div>
              </div>
            )}
            {cur.id !== meId && <Toggle checked={cur.active} onChange={(v) => setCur({ ...cur, active: v })} label="Account active" />}
          </div>
        )}
      </Modal>
    </>
  );
}
