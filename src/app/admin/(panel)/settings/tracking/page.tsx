import { requirePage } from '@/lib/auth';
import { getSetting, maskSecrets } from '@/lib/settings';
import { TRACKING_SCHEMA } from '@/lib/setting-schemas';
import { PageHead } from '@/components/admin/ui';
import { SettingsForm } from '@/components/admin/SettingsForm';

export const metadata = { title: 'Tracking & Google' };

export default async function Page() {
  await requirePage('settings.manage');
  const value = maskSecrets(await getSetting('tracking'));
  return (
    <>
      <PageHead title="Tracking & Google" sub="Meta Pixel, Conversions API, GTM, GA4 and Search Console." />
      <SettingsForm settingKey="tracking" initial={value as never} sections={TRACKING_SCHEMA} />
    </>
  );
}
