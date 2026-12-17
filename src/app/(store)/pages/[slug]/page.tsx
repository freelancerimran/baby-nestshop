import { PolicyPage, policyMeta } from '@/components/store/PolicyPage';
export const generateMetadata = ({ params }: { params: { slug: string } }) => policyMeta(params.slug);
export default function Page({ params }: { params: { slug: string } }) { return <PolicyPage slug={params.slug} />; }
