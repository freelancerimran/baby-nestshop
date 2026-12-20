'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShoppingCart, Package, Boxes, Truck, BarChart3, Layers, Palette, FileText, Settings, CreditCard, Radar, Users, Tags, Bike, Image as ImageIcon, Ticket, Megaphone, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const ICONS = { dash: LayoutDashboard, orders: ShoppingCart, products: Package, brands: Layers, categories: Tags, stock: Boxes, shipments: Truck, reports: BarChart3, hero: ImageIcon, home: Palette, pages: FileText, store: Settings, payments: CreditCard, couriers: Bike, tracking: Radar, users: Users, coupons: Ticket, landing: Megaphone };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number };
export type NavGroup = { title: string; items: NavItem[] };

export function AdminNav({ groups, brand }: { groups: NavGroup[]; brand: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const body = (
    <nav className="flex h-full flex-col gap-6 overflow-y-auto p-4 scrollbar-thin" aria-label="Admin">
      <div className="px-2 pt-1">{brand}</div>
      {groups.map((g) => (
        <div key={g.title}>
          <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-widest text-ink-400">{g.title}</p>
          <ul className="space-y-0.5">
            {g.items.map((i) => {
              const Icon = ICONS[i.icon];
              const on = i.href === '/admin' ? path === '/admin' : path.startsWith(i.href);
              return (
                <li key={i.href}>
                  <Link href={i.href} onClick={() => setOpen(false)} className={cn('flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition', on ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-600 hover:bg-ink-100')}>
                    <Icon size={18} /> <span className="flex-1">{i.label}</span>
                    {!!i.badge && <span className={cn('rounded-full px-1.5 text-[11px] font-bold tnum', on ? 'bg-white/25' : 'bg-brand-100 text-brand-800')}>{i.badge}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-ink-200/70 bg-white lg:block">{body}</aside>
      <button onClick={() => setOpen(true)} className="btn btn-outline btn-sm fixed left-4 top-[14px] z-30 lg:hidden" aria-label="Open menu"><Menu size={18} /></button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink-900/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-white shadow-pop">
            <button onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-full p-2 hover:bg-ink-100" aria-label="Close menu"><X size={18} /></button>
            {body}
          </div>
        </div>
      )}
    </>
  );
}
