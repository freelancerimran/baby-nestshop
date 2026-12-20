import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLandingSeo, getLandingView } from '@/lib/landing/queries';
import { LandingView } from '@/components/landing/LandingView';

export const dynamic = 'force-dynamic';

type Props = { params: { slug: string }; searchParams: { preview?: string } };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const lp = await getLandingSeo(params.slug);
  if (!lp) return { title: 'Not found', robots: { index: false } };
  const title = lp.seoTitle || lp.title;
  const description = lp.seoDescription || undefined;
  const image = lp.ogImageUrl || lp.product?.images[0] || '';
  const draft = !lp.published || !!searchParams.preview;
  return {
    title: { absolute: title },
    description,
    robots: draft ? { index: false, follow: false } : undefined,
    alternates: { canonical: `/lp/${params.slug}` },
    openGraph: { title, description, type: 'website', url: `/lp/${params.slug}`, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function LandingPageRoute({ params, searchParams }: Props) {
  const view = await getLandingView(params.slug, searchParams.preview?.slice(0, 80));
  if (!view) notFound();
  return <LandingView view={view} />;
}
