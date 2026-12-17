'use server';
import { redirect } from 'next/navigation';
import { login, logout } from '@/lib/auth';

export async function loginAction(_prev: { error?: string } | null, fd: FormData) {
  const ok = await login(String(fd.get('email') || ''), String(fd.get('password') || ''));
  if (!ok) return { error: 'Incorrect email or password.' };
  redirect('/admin');
}

export async function logoutAction() {
  logout();
  redirect('/admin/login');
}
