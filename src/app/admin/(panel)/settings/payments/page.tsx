import { requirePage } from '@/lib/auth';
import { getSetting, maskSecrets } from '@/lib/settings';
import { PAYMENTS_SCHEMA } from '@/lib/setting-schemas';
import { PageHead } from '@/components/admin/ui';
import { SettingsForm } from '@/components/admin/SettingsForm';

export const metadata = { title: 'Payments' };

export default async function Page() {
  await requirePage('settings.manage');
  const value = maskSecrets(await getSetting('payments'));
  return (
    <>
      <PageHead title="Payments" sub="Enable payment methods, configure personal bKash/Nagad and gateway credentials." />
      <SettingsForm settingKey="payments" initial={value as never} sections={PAYMENTS_SCHEMA} />
    </>
  );
}
