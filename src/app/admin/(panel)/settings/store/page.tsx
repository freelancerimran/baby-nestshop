import { requirePage } from '@/lib/auth';
import { getSetting, maskSecrets } from '@/lib/settings';
import { STORE_SCHEMA } from '@/lib/setting-schemas';
import { PageHead } from '@/components/admin/ui';
import { compactLogoSrc, mainLogoSrc } from '@/components/store/Logo';
import { SettingsForm } from '@/components/admin/SettingsForm';

export const metadata = { title: 'Store settings' };

export default async function Page() {
  await requirePage('settings.manage');
  const store = await getSetting('store');
  const value = maskSecrets(store);
  return (
    <>
      <PageHead title="Store settings" sub="Logo, contact details, delivery charges and footer." />
      <div className="card mb-6 grid gap-4 p-5 sm:grid-cols-3">
        <div><p className="label">Header / admin</p><div className="flex h-24 items-center justify-center rounded-xl border border-ink-200 bg-white p-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={compactLogoSrc(store)} alt="" className="max-h-full max-w-full object-contain" /></div></div>
        <div><p className="label">Footer / login</p><div className="flex h-24 items-center justify-center rounded-xl border border-ink-200 bg-ink-50 p-3">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={mainLogoSrc(store)} alt="" className="max-h-full max-w-full object-contain" /></div></div>
        <div className="text-sm text-ink-600"><p className="font-semibold text-ink-900">Add or change your logo</p><p className="mt-1">Use the upload boxes below: <b>Main logo</b>, optional <b>Header logo</b> and <b>Favicon</b>. Click <b>Save</b> and the storefront, admin and login update. PNG with a transparent background works best.</p></div>
      </div>
      <SettingsForm settingKey="store" initial={value as never} sections={STORE_SCHEMA} />
    </>
  );
}
