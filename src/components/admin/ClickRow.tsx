'use client';
import { useRouter } from 'next/navigation';

export function ClickRow({ href, children, active }: { href: string; children: React.ReactNode; active?: boolean }) {
  const router = useRouter();
  return <tr className={`row-link ${active ? 'bg-brand-50/70' : ''}`} onClick={() => router.push(href, { scroll: false })}>{children}</tr>;
}
