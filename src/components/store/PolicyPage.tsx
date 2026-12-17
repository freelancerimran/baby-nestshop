import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { renderMarkdown } from '@/lib/markdown';
import { dOnly } from '@/lib/utils';

export async function policyMeta(slug: string) {
  const p = await db.page.findUnique({ where: { slug } });
  return { title: p?.title ?? 'Page' };
}

export async function PolicyPage({ slug }: { slug: string }) {
  const page = await db.page.findUnique({ where: { slug } });
  if (!page || !page.published) notFound();
  return (
    <article className="container-x max-w-3xl py-10 sm:py-14">
      <h1 className="font-display text-3xl font-semibold sm:text-4xl">{page.title}</h1>
      <p className="mt-2 text-sm text-ink-500">Last updated {dOnly(page.updatedAt)}</p>
      <div className="prose-policy mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.content) }} />
    </article>
  );
}
