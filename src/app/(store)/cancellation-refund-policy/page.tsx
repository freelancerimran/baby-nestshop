import { PolicyPage, policyMeta } from '@/components/store/PolicyPage';
export const generateMetadata = () => policyMeta('cancellation-refund-policy');
export default function Page() { return <PolicyPage slug="cancellation-refund-policy" />; }
