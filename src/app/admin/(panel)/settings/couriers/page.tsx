import { requirePage } from '@/lib/auth';
import { getSetting, maskSecrets } from '@/lib/settings';
import { COURIERS_SCHEMA } from '@/lib/setting-schemas';
import { PageHead } from '@/components/admin/ui';
import { SettingsForm } from '@/components/admin/SettingsForm';

export const metadata = { title: 'Couriers' };

export default async function Page() {
  await requirePage('settings.manage');
  const value = maskSecrets(await getSetting('couriers'));
  return (
    <>
      <PageHead title="Couriers" sub="Steadfast, Pathao, RedX and a Mock mode for testing parcel booking." />
      <SettingsForm settingKey="couriers" initial={value as never} sections={COURIERS_SCHEMA} />
    </>
  );
}
