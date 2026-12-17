import { PolicyPage, policyMeta } from '@/components/store/PolicyPage';
export const generateMetadata = () => policyMeta('privacy-policy');
export default function Page() { return <PolicyPage slug="privacy-policy" />; }
