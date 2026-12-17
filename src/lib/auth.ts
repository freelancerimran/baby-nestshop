import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import bcrypt from 'bcryptjs';
import { db } from './db';
import { SESSION_COOKIE, signSession, verifySession } from './session-token';
import { can, type Permission } from './permissions';

export type SessionUser = { id: string; name: string; email: string; role: 'ADMIN' | 'MODERATOR' | 'STAFF'; permissions: string[] };

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = cookies().get(SESSION_COOKIE)?.value;
  const s = await verifySession(token);
  if (!s) return null;
  const u = await db.user.findUnique({ where: { id: s.uid } });
  if (!u || !u.active) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role, permissions: u.permissions };
});

export async function requireUser(): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect('/admin/login');
  return u;
}

/** For pages: redirects to the dashboard when the permission is missing. */
export async function requirePage(p: Permission): Promise<SessionUser> {
  const u = await requireUser();
  if (!can(u, p)) redirect('/admin?denied=1');
  return u;
}

/** For server actions / API routes: throws instead of redirecting. */
export async function requireAction(p: Permission): Promise<SessionUser> {
  const u = await getUser();
  if (!u) throw new Error('Please sign in again.');
  if (!can(u, p)) throw new Error('You do not have permission to do this.');
  return u;
}

export async function login(email: string, password: string) {
  const u = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!u || !u.active) return false;
  const ok = await bcrypt.compare(password, u.passwordHash);
  if (!ok) return false;
  const token = await signSession({ uid: u.id });
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 86400,
  });
  return true;
}

export function logout() {
  cookies().delete(SESSION_COOKIE);
}

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
