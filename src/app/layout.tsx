import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, Noto_Sans_Bengali } from 'next/font/google';
import './globals.css';
import { getSetting } from '@/lib/settings';

// One family everywhere: Plus Jakarta Sans (Latin) + Noto Sans Bengali (Bangla fallback),
// with tabular number font fallback on --font-num.
const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const bn = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bn',
  display: 'swap',
});

export const dynamic = 'force-dynamic';

// Favicon comes from Admin → Settings → Store (falls back to the built-in src/app/icon.png).
export async function generateMetadata(): Promise<Metadata> {
  let favicon = '';
  try {
    favicon = (await getSetting('store')).faviconUrl || '';
  } catch {
    /* DB not reachable → use built-in icon */
  }
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
    title: 'BabyNest',
    ...(favicon ? { icons: { icon: favicon, shortcut: favicon, apple: favicon } } : {}),
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${bn.variable}`}
      style={{ '--font-num': 'ui-sans-serif, system-ui, -apple-system, sans-serif' } as React.CSSProperties}
    >
      <body>{children}</body>
    </html>
  );
}
