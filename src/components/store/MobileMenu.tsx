'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

export function MobileMenu({ links }: { links: { href: string; label: string }[] }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();
  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [open]);

  // Rendered through a portal on <body>: the sticky header uses backdrop-blur, which would otherwise trap
  // a `position: fixed` child inside the header's box (that was the clipped/half-visible menu).
  const panel = open && (
    <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
      <div className="absolute inset-0 animate-fadeIn bg-ink-900/40" onClick={() => setOpen(false)} />
      <nav className="absolute left-0 top-0 h-full w-[300px] max-w-[85vw] animate-slideInLeft overflow-y-auto bg-white p-5 shadow-pop">
        <div className="mb-3 flex items-center justify-between">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-wordmark.png" alt="BabyNest" className="h-8 w-auto" />
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-full p-2 hover:bg-ink-100"><X size={20} /></button>
        </div>
        <ul className="space-y-1">
          {links.map((l) => (
            <li key={l.href + l.label}><Link href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-[15px] font-semibold text-ink-800 hover:bg-ink-100">{l.label}</Link></li>
          ))}
        </ul>
      </nav>
    </div>
  );

  return (
    <div className="lg:hidden">
      <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="rounded-full p-2.5 hover:bg-ink-100"><Menu size={22} /></button>
      {mounted && panel ? createPortal(panel, document.body) : null}
    </div>
  );
}
