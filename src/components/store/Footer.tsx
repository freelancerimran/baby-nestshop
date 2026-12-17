import Link from 'next/link';
import { Mail, MapPin, Phone, Facebook, Instagram, Youtube, MessageCircle } from 'lucide-react';
import { db } from '@/lib/db';
import { getSetting, getPublicPayments } from '@/lib/settings';
import { Logo, mainLogoSrc } from './Logo';

export async function Footer() {
  const [store, pay, cats, brands, pages] = await Promise.all([
    getSetting('store'), getPublicPayments(),
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], take: 6 }),
    db.brand.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    db.page.findMany({ where: { published: true }, select: { slug: true, title: true }, orderBy: { title: 'asc' } }),
  ]);
  const legal = ['privacy-policy', 'terms-and-conditions', 'cancellation-refund-policy'];
  const route = (slug: string) => (legal.includes(slug) ? `/${slug}` : `/pages/${slug}`);
  const rank = (slug: string) => { const i = legal.indexOf(slug); return i < 0 ? 99 : i; };
  const ordered = [...pages].sort((a, b) => rank(a.slug) - rank(b.slug));
  const badges = [
    pay.cod.enabled && 'Cash on Delivery', pay.bkash.enabled && 'bKash', pay.nagad.enabled && 'Nagad',
    pay.sslcommerz.enabled && 'Cards & Mobile Banking',
  ].filter(Boolean) as string[];
  const socials = [
    { href: store.facebook, icon: Facebook, label: 'Facebook' }, { href: store.instagram, icon: Instagram, label: 'Instagram' },
    { href: store.youtube, icon: Youtube, label: 'YouTube' }, { href: store.whatsapp ? `https://wa.me/${store.whatsapp.replace(/\D/g, '')}` : '', icon: MessageCircle, label: 'WhatsApp' },
  ].filter((s) => s.href);

  return (
    <footer className="mt-24 bg-brand-800 text-[#D6E3DC]">
      <div className="container-x grid gap-10 py-16 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.3fr]">
        <div className="space-y-5">
          <span className="inline-block rounded-2xl bg-[#F6F2EB] p-3"><Logo src={mainLogoSrc(store)} name={store.name} className="h-16" /></span>
          <p className="max-w-sm text-sm leading-7">{store.footerAbout}</p>
          {socials.length > 0 && (
            <div className="flex gap-2">
              {socials.map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className="rounded-full border border-white/25 p-2.5 text-white transition hover:bg-white hover:text-brand-800"><s.icon size={18} /></a>
              ))}
            </div>
          )}
        </div>
        <FooterCol title="Shop">
          <Link href="/shop">All products</Link>
          {cats.map((c) => <Link key={c.id} href={`/shop?category=${c.slug}`}>{c.name}</Link>)}
        </FooterCol>
        <FooterCol title="Our brands">
          {brands.length === 0 && <span className="opacity-60">—</span>}
          {brands.map((b) => <Link key={b.id} href={`/brand/${b.slug}`}>{b.name}</Link>)}
        </FooterCol>
        <FooterCol title="Help & policies">
          {ordered.map((p) => <Link key={p.slug} href={route(p.slug)}>{p.title}</Link>)}
          <Link href="/track">Track your order</Link>
        </FooterCol>
        <div>
          <h3 className="mb-5 text-sm tracking-wide text-white">Contact</h3>
          <ul className="space-y-3 text-sm">
            {store.phone && <li className="flex gap-2.5"><Phone size={16} className="mt-0.5 shrink-0 text-[#9FC4B5]" /><a href={`tel:${store.phone.replace(/\s/g, '')}`} className="tnum hover:text-white">{store.phone}</a></li>}
            {store.email && <li className="flex gap-2.5"><Mail size={16} className="mt-0.5 shrink-0 text-[#9FC4B5]" /><a href={`mailto:${store.email}`} className="hover:text-white">{store.email}</a></li>}
            {store.address && <li className="flex gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-[#9FC4B5]" /><span>{store.address}</span></li>}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/15">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-6 text-xs md:flex-row">
          <p>© {new Date().getFullYear()} {store.name}. All rights reserved.</p>
          <p className="text-center">{badges.join(' · ')}{badges.length > 0 && ' · '}Secure checkout · Nationwide delivery</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-5 text-sm tracking-wide text-white">{title}</h3>
      <div className="flex flex-col gap-3 text-sm [&_a:hover]:text-white">{children}</div>
    </div>
  );
}
