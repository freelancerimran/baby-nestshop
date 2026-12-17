'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { hashPassword } from '@/lib/auth';
import { ALL_PERMISSIONS, DEFAULT_PERMISSIONS } from '@/lib/permissions';
import { guard } from './_guard';

const schema = z.object({
  id: z.string().optional(), name: z.string().trim().min(2, 'Name is required').max(80), email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().max(100).optional(), role: z.enum(['ADMIN', 'MODERATOR', 'STAFF']), permissions: z.array(z.string()).default([]), active: z.boolean().default(true),
});

export async function saveUser(input: unknown) {
  return guard('users.manage', async (me) => {
    const p = schema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const d = p.data;
    const perms = d.role === 'ADMIN' ? ALL_PERMISSIONS : (d.permissions.length ? d.permissions : DEFAULT_PERMISSIONS[d.role]).filter((x) => (ALL_PERMISSIONS as string[]).includes(x));
    if (d.id === me.id && (d.role !== 'ADMIN' || !d.active)) throw new Error('You cannot remove your own admin access.');
    if (d.id) {
      if (d.password && d.password.length < 8) throw new Error('Password must be at least 8 characters.');
      await db.user.update({ where: { id: d.id }, data: { name: d.name, email: d.email, role: d.role, permissions: perms, active: d.active, ...(d.password ? { passwordHash: await hashPassword(d.password) } : {}) } });
    } else {
      if (!d.password || d.password.length < 8) throw new Error('Set a password of at least 8 characters.');
      await db.user.create({ data: { name: d.name, email: d.email, role: d.role, permissions: perms, active: d.active, passwordHash: await hashPassword(d.password) } });
    }
    return {};
  });
}
