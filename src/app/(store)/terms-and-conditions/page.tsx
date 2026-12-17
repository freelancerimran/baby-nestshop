import { PolicyPage, policyMeta } from '@/components/store/PolicyPage';
export const generateMetadata = () => policyMeta('terms-and-conditions');
export default function Page() { return <PolicyPage slug="terms-and-conditions" />; }
