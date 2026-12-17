import Link from 'next/link';
import { Search, PackageSearch } from 'lucide-react';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { Logo, compactLogoSrc } from './Logo';
import { CartButton } from './CartButton';
import { MobileMenu } from './MobileMenu';

export async function Header() {
  const [store, cats, brands] = await Promise.all([
    getSetting('store'),
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], take: 7 }),
    db.brand.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
  ]);
  const links = [
    { href: '/shop', label: 'All products' },
    ...cats.map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })),
    ...brands.map((b) => ({ href: `/brand/${b.slug}`, label: b.name })),
    { href: '/track', label: 'Track order' },
  ];
  const nav = [{ href: '/shop', label: 'All products' }, ...cats.slice(0, 3).map((c) => ({ href: `/shop?category=${c.slug}`, label: c.name })), ...brands.slice(0, 1).map((b) => ({ href: `/brand/${b.slug}`, label: b.name }))];
  return (
    <header className="sticky top-0 z-40 border-b border-[#E3DCCF] bg-[#F6F2EB]/90 backdrop-blur">
      {store.announcement && (
        <div className="bg-brand-800 px-4 py-2.5 text-center text-xs tracking-wide text-[#E6EFEA] sm:text-[13px]">{store.announcement}</div>
      )}
      <div className="container-x flex h-[72px] items-center gap-3 sm:h-[80px] lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex items-center gap-3">
          <MobileMenu links={links} />
          <nav className="hidden items-center gap-7 text-sm text-ink-800 lg:flex" aria-label="Main">
            {nav.map((l) => <Link key={l.href} href={l.href} className="whitespace-nowrap transition hover:text-brand-700">{l.label}</Link>)}
          </nav>
        </div>
        <Logo src={compactLogoSrc(store)} name={store.name} className="h-9 sm:h-10" />
        <div className="ml-auto flex items-center justify-end gap-2 sm:gap-3">
          <form action="/shop" role="search" className="relative hidden md:block">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input name="q" placeholder="Search products…" aria-label="Search products" className="h-10 w-40 rounded-full border border-[#DCD4C4] bg-white/70 pl-10 pr-4 text-sm placeholder:text-ink-400 focus:border-brand-600 focus:outline-none xl:w-56" />
          </form>
          <Link href="/track" className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm text-ink-700 hover:bg-white/70 xl:flex"><PackageSearch size={17} /> Track order</Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}
