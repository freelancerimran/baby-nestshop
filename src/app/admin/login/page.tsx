import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { getSetting } from '@/lib/settings';
import { mainLogoSrc } from '@/components/store/Logo';
import { LoginForm } from '@/components/admin/LoginForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin sign in', robots: { index: false } };

export default async function LoginPage() {
  if (await getUser()) redirect('/admin');
  const store = await getSetting('store');
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-ink-50 via-white to-brand-50 p-4">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={mainLogoSrc(store)} alt={store.name} className="mx-auto mb-6 h-28 w-auto object-contain" />
        <div className="card p-7"><h1 className="mb-1 text-xl font-semibold">Sign in to dashboard</h1><p className="mb-5 text-sm text-ink-500">Admin, moderator and staff access</p><LoginForm /></div>
      </div>
    </div>
  );
}
