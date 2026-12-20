'use client';
import type { LandingAttribution } from '@/lib/landing/attribution';

/** Browser-only helpers for landing tracking. Everything lives in sessionStorage (per tab session) and fails soft. */

const rand = (n = 16) => {
  try {
    const a = new Uint8Array(n);
    crypto.getRandomValues(a);
    return Array.from(a, (b) => (b % 36).toString(36)).join('');
  } catch {
    return Math.random().toString(36).slice(2, 2 + n).padEnd(n, '0');
  }
};

function ss(key: string, make: () => string) {
  try {
    const v = sessionStorage.getItem(key);
    if (v) return v;
    const next = make();
    sessionStorage.setItem(key, next);
    return next;
  } catch {
    return make();
  }
}

/** Stable for this browser tab session → deterministic vc_/atc_ ids survive reloads. */
export const sessionKey = () => ss('bn_sk', () => rand(16));

/** Same id for every InitiateCheckout of this lp+tier in this session (reloads dedupe at Meta). */
export const checkoutSessionId = (lpId: string, tierId: string) => ss(`bn_ck_${lpId}_${tierId}`, () => `${lpId.slice(-8)}${rand(12)}`);

const attrKey = (lpId: string) => `bn_lp_attr_${lpId}`;
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'] as const;

/** First touch per session wins; called on landing view. */
export function captureAttribution(lpId: string): LandingAttribution {
  const existing = readAttribution(lpId);
  if (existing?.token) return existing;
  const a: LandingAttribution = { token: `at_${rand(20)}`, sessionKey: sessionKey() };
  try {
    const q = new URLSearchParams(window.location.search);
    for (const k of UTM) {
      const v = q.get(k);
      if (v) a[k] = v.slice(0, k === 'fbclid' ? 500 : 200);
    }
    a.landingUrl = (window.location.origin + window.location.pathname).slice(0, 500);
    sessionStorage.setItem(attrKey(lpId), JSON.stringify(a));
  } catch { /* ignore */ }
  return a;
}

export function readAttribution(lpId: string): LandingAttribution | undefined {
  try {
    const raw = sessionStorage.getItem(attrKey(lpId));
    if (!raw) return undefined;
    const v: unknown = JSON.parse(raw);
    return v && typeof v === 'object' ? (v as LandingAttribution) : undefined;
  } catch {
    return undefined;
  }
}

/** Fire-once guard keyed by event id (sessionStorage); the deterministic id also dedupes at Meta if storage is blocked. */
export function firstTime(eventId: string) {
  try {
    if (sessionStorage.getItem(`bn_ev_${eventId}`)) return false;
    sessionStorage.setItem(`bn_ev_${eventId}`, '1');
  } catch { /* ignore */ }
  return true;
}
