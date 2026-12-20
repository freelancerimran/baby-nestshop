import Link from 'next/link';
import { Store, LogOut, Plus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { db } from '@/lib/db';
import { logoutAction } from '@/actions/auth';
import { AdminNav, type NavGroup } from '@/components/admin/AdminNav';
import { initials } from '@/lib/utils';
import { getSetting } from '@/lib/settings';
import { compactLogoSrc } from '@/components/store/Logo';

export const dynamic = 'force-dynamic';
export const metadata = { title: { default: 'Dashboard', template: '%s · BabyNest Admin' }, robots: { index: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const store = await getSetting('store');
  const pending = can(u, 'orders.view') ? await db.order.count({ where: { status: 'PENDING' } }) : 0;
  const groups: NavGroup[] = [
    { title: 'Overview', items: [{ href: '/admin', label: 'Dashboard', icon: 'dash' }, ...(can(u, 'orders.view') ? [{ href: '/admin/orders', label: 'Orders', icon: 'orders' as const, badge: pending }] : []), ...(can(u, 'reports.view') ? [{ href: '/admin/reports', label: 'Reports', icon: 'reports' as const }] : [])] },
    { title: 'Catalog', items: [
      ...(can(u, 'products.view') ? [{ href: '/admin/products', label: 'Products', icon: 'products' as const }, { href: '/admin/brands', label: 'Sub-brands', icon: 'brands' as const }, { href: '/admin/categories', label: 'Categories', icon: 'categories' as const }] : []),
      ...(can(u, 'coupons.manage') ? [{ href: '/admin/coupons', label: 'Coupons', icon: 'coupons' as const }] : []),
      ...(can(u, 'stock.view') ? [{ href: '/admin/stock', label: 'Stock', icon: 'stock' as const }] : []),
      ...(can(u, 'shipments.manage') ? [{ href: '/admin/shipments', label: 'Shipments & finance', icon: 'shipments' as const }] : []),
    ] },
    ...(can(u, 'content.manage') || can(u, 'landing.manage') ? [{ title: 'Storefront', items: [
      ...(can(u, 'content.manage') ? [{ href: '/admin/content/hero', label: 'Hero slider', icon: 'hero' as const }, { href: '/admin/content/home', label: 'Homepage & banners', icon: 'home' as const }, { href: '/admin/content/pages', label: 'Policy pages', icon: 'pages' as const }] : []),
      ...(can(u, 'landing.manage') || can(u, 'content.manage') ? [{ href: '/admin/landing-pages', label: 'Landing pages', icon: 'landing' as const }] : []),
    ] }] : []),
    ...(can(u, 'settings.manage') || can(u, 'users.manage') ? [{ title: 'Settings', items: [
      ...(can(u, 'settings.manage') ? [{ href: '/admin/settings/store', label: 'Store & logo', icon: 'store' as const }, { href: '/admin/settings/payments', label: 'Payments', icon: 'payments' as const }, { href: '/admin/settings/couriers', label: 'Couriers', icon: 'couriers' as const }, { href: '/admin/settings/tracking', label: 'Tracking & Google', icon: 'tracking' as const }] : []),
      ...(can(u, 'users.manage') ? [{ href: '/admin/settings/users', label: 'Team & roles', icon: 'users' as const }] : []),
    ] }] : []),
  ];
  const brand = (
    <Link href="/admin" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={compactLogoSrc(store)} alt={store.name} className="h-9 w-auto max-w-[190px] object-contain" />
    </Link>
  );
  return (
    <div className="min-h-screen bg-ink-50">
      <AdminNav groups={groups} brand={brand} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-ink-200/70 bg-white/90 pl-16 pr-4 backdrop-blur sm:pr-6 lg:pl-6">
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Link href="/" target="_blank" className="btn btn-outline btn-sm hidden sm:inline-flex"><Store size={16} /> View store</Link>
            {can(u, 'orders.create') && <Link href="/admin/orders?new=1" className="btn btn-dark btn-sm"><Plus size={16} /> New order</Link>}
            <div className="flex items-center gap-2.5 border-l border-ink-200 pl-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">{initials(u.name)}</span>
              <div className="hidden leading-tight sm:block"><p className="text-sm font-semibold">{u.name}</p><p className="text-xs capitalize text-ink-500">{u.role.toLowerCase()}</p></div>
              <form action={logoutAction}><button className="btn btn-ghost btn-sm" aria-label="Sign out"><LogOut size={17} /></button></form>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
