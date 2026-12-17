import type { Metadata } from 'next';
import Script from 'next/script';
import { getSetting } from '@/lib/settings';
import { CartProvider } from '@/components/store/cart';
import { TrackingProvider } from '@/components/store/tracking';
import { Header } from '@/components/store/Header';
import { Footer } from '@/components/store/Footer';
import { CartDrawer } from '@/components/store/CartDrawer';

export const dynamic = 'force-dynamic';

function gscToken(snippet: string) {
  const s = (snippet || '').trim();
  if (!s) return '';
  const m = s.match(/content\s*=\s*["']([^"']+)["']/i);
  return (m ? m[1] : s).replace(/[^A-Za-z0-9_\-]/g, '');
}

export async function generateMetadata(): Promise<Metadata> {
  const [store, t] = await Promise.all([getSetting('store'), getSetting('tracking')]);
  const token = t.gscEnabled ? gscToken(t.gscSnippet) : '';
  return {
    title: { default: store.metaTitle || store.name, template: `%s | ${store.name}` },
    description: store.metaDescription,
    ...(token ? { verification: { google: token } } : {}),
  };
}

// Storefront typography: Noto Sans Bengali Regular 400 everywhere (also inside portals such as the mobile menu).
const STORE_CSS = `body{background:#F6F2EB}body,body *{font-family:var(--font-bn),ui-sans-serif,system-ui,sans-serif !important;font-weight:400 !important}`;

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [t, store] = await Promise.all([getSetting('tracking'), getSetting('store')]);
  const gtm = t.gtmEnabled && /^GTM-[A-Z0-9]+$/.test(t.gtmId.trim()) ? t.gtmId.trim() : '';
  const ga4 = t.ga4Enabled && /^G-[A-Z0-9]+$/.test(t.ga4Id.trim()) ? t.ga4Id.trim() : '';
  return (
    <CartProvider>
      <style dangerouslySetInnerHTML={{ __html: STORE_CSS }} />
      <TrackingProvider cfg={{ enabled: t.enabled, pixelId: t.pixelId.trim() }}>
        {gtm && (
          <>
            <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}</Script>
            <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${gtm}`} height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} /></noscript>
          </>
        )}
        {ga4 && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');`}</Script>
          </>
        )}
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <CartDrawer freeOver={store.freeShippingOver} />
      </TrackingProvider>
    </CartProvider>
  );
}
