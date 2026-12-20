'use client';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Script from 'next/script';

type Cfg = { enabled: boolean; pixelId: string };
declare global { interface Window { fbq?: (...a: unknown[]) => void; _fbq?: unknown; __bnNoTrack?: boolean } }

type Matching = Record<string, string>;
/** eventId: pass a deterministic id (lib/landing/event-ids.ts) so browser + CAPI share it; omitted = random. */
export type TrackOpts = { eventId?: string };
const Ctx = createContext<{ track: (event: string, data?: Record<string, unknown>, opts?: TrackOpts) => void; purchase: (eventId: string, data: Record<string, unknown>, matching?: Matching) => boolean }>({
  track: () => undefined, purchase: () => false,
});
export const useTrack = () => useContext(Ctx);

// fbevents.js loads asynchronously; retry briefly until fbq exists so early events (PageView) are not lost.
function fireFbq(args: unknown[], tries = 0) {
  if (typeof window === 'undefined') return;
  if (window.fbq) { try { window.fbq(...args); } catch { /* ignore */ } return; }
  if (tries < 20) setTimeout(() => fireFbq(args, tries + 1), 300);
}

/** Draft / preview pages never send Pixel or CAPI events (flag set by <NoTrack/>, or ?preview= in the URL). */
export function trackingSuppressed() {
  if (typeof window === 'undefined') return true;
  if (window.__bnNoTrack) return true;
  try { return new URLSearchParams(window.location.search).has('preview'); } catch { return false; }
}

const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/**
 * Storefront-only Meta Pixel. Every browser event is sent twice with the SAME event_id:
 * once through fbq (browser) and once to /api/track (server -> Conversions API). Meta de-duplicates them.
 * This provider is mounted only in the (store) layout, so admin pages never load the Pixel.
 */
export function TrackingProvider({ cfg, children }: { cfg: Cfg; children: React.ReactNode }) {
  const pathname = usePathname();
  const on = cfg.enabled && !!cfg.pixelId;

  const track = useCallback((event: string, data?: Record<string, unknown>, opts?: TrackOpts) => {
    if (!on || trackingSuppressed()) return;
    const eventId = (opts?.eventId || uid()).slice(0, 80);
    fireFbq(['track', event, data ?? {}, { eventID: eventId }]);
    try {
      fetch('/api/track', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
        body: JSON.stringify({ event, eventId, url: window.location.href, data }),
      }).catch(() => undefined);
    } catch { /* ignore */ }
  }, [on]);

  // Browser Purchase. The server sends the matching CAPI Purchase from the saved order with the same eventId (de-duplicated by Meta).
  // `matching` = customer details used for Advanced Matching (the Pixel hashes them in the browser before sending).
  const purchase = useCallback((eventId: string, data: Record<string, unknown>, matching?: Matching) => {
    if (!on || trackingSuppressed()) return false;
    const pid = cfg.pixelId.replace(/[^0-9]/g, '');
    if (matching && Object.keys(matching).length) fireFbq(['init', pid, matching]);
    fireFbq(['track', 'Purchase', data, { eventID: eventId }]);
    return true;
  }, [on, cfg.pixelId]);

  useEffect(() => {
    if (!on) return;
    try {
      const fbclid = new URLSearchParams(window.location.search).get('fbclid');
      if (fbclid && !document.cookie.includes('_fbc=')) {
        document.cookie = `_fbc=fb.1.${Date.now()}.${fbclid}; path=/; max-age=7776000; SameSite=Lax`;
      }
    } catch { /* ignore */ }
  }, [on]);

  useEffect(() => { track('PageView'); }, [pathname, track]);

  const value = useMemo(() => ({ track, purchase }), [track, purchase]);
  return (
    <Ctx.Provider value={value}>
      {on && (
        <Script id="fb-pixel" strategy="afterInteractive">{`
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init','${cfg.pixelId.replace(/[^0-9]/g, '')}');`}</Script>
      )}
      {children}
    </Ctx.Provider>
  );
}

/** Mount on preview/draft pages. Layout effects run before the provider's PageView effect, so even PageView is skipped. */
export function NoTrack() {
  useLayoutEffect(() => {
    window.__bnNoTrack = true;
    return () => { window.__bnNoTrack = false; };
  }, []);
  return null;
}

/** Fires a one-off event when mounted (ViewContent, InitiateCheckout...). */
export function TrackOnMount({ event, data, once }: { event: string; data?: Record<string, unknown>; once?: string }) {
  const { track } = useTrack();
  useEffect(() => {
    if (once) { try { if (sessionStorage.getItem(once)) return; sessionStorage.setItem(once, '1'); } catch { /* ignore */ } }
    track(event, data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

export function PurchaseOnMount({ eventId, data, orderNumber, matching }: { eventId: string; data: Record<string, unknown>; orderNumber: string; matching?: Matching }) {
  const { purchase } = useTrack();
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    const k = `bn_purchase_${orderNumber}`;
    try { if (localStorage.getItem(k)) return; } catch { /* storage blocked: rely on the ref + event_id dedup */ }
    // Wait a moment so fbevents.js can load; fireFbq also retries until fbq exists.
    // The "already sent" flag is written only AFTER firing, so React strict-mode double effects / reloads cannot swallow the event.
    const t = setTimeout(() => {
      if (fired.current) return;
      if (purchase(eventId, data, matching)) {
        fired.current = true;
        try { localStorage.setItem(k, '1'); } catch { /* ignore */ }
      }
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
