import 'server-only';
import { createHash } from 'crypto';
import { db } from './db';
import { getSetting } from './settings';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const clean = (s?: string | null) => (s || '').trim().toLowerCase();

/** Bangladesh numbers -> E.164 digits without '+', e.g. 8801XXXXXXXXX. */
const phoneForMeta = (p?: string | null) => {
  const d = (p || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('880')) return d;
  if (d.startsWith('0')) return '880' + d.slice(1);
  return d;
};

export type MetaUser = {
  email?: string; phone?: string; name?: string; city?: string; externalId?: string;
  fbp?: string; fbc?: string; ip?: string; ua?: string;
};

export function buildUserData(u: MetaUser) {
  const out: Record<string, unknown> = {};
  const em = clean(u.email); if (em) out.em = [sha(em)];
  const ph = phoneForMeta(u.phone); if (ph) out.ph = [sha(ph)];
  const parts = clean(u.name).split(/\s+/).filter(Boolean);
  if (parts[0]) out.fn = [sha(parts[0])];
  if (parts.length > 1) out.ln = [sha(parts[parts.length - 1])];
  const ct = clean(u.city).replace(/[^a-z]/g, ''); if (ct) out.ct = [sha(ct)];
  out.country = [sha('bd')];
  const ext = u.externalId || (ph ? ph : ''); if (ext) out.external_id = [sha(ext)];
  if (u.fbp) out.fbp = u.fbp;
  if (u.fbc) out.fbc = u.fbc;
  if (u.ip) out.client_ip_address = u.ip;
  if (u.ua) out.client_user_agent = u.ua;
  return out;
}

export async function sendCapi(p: {
  event: string; eventId: string; url?: string; user: MetaUser; custom?: Record<string, unknown>; time?: number;
}) {
  const t = await getSetting('tracking');
  if (!t.enabled || !t.capiEnabled || !t.pixelId || !t.capiToken) return { skipped: true };
  const body: Record<string, unknown> = {
    data: [{
      event_name: p.event,
      event_time: p.time ?? Math.floor(Date.now() / 1000),
      event_id: p.eventId,
      event_source_url: p.url,
      action_source: 'website',
      user_data: buildUserData(p.user),
      custom_data: p.custom,
    }],
  };
  if (t.testEventCode) body.test_event_code = t.testEventCode;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(t.pixelId)}/events?access_token=${encodeURIComponent(t.capiToken)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal, cache: 'no-store',
    });
    if (!res.ok) console.error('[CAPI] failed', res.status, await res.text().catch(() => ''));
    return { ok: res.ok };
  } catch (e) {
    console.error('[CAPI] error', (e as Error).message);
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Server-side Purchase for STOREFRONT orders only. Admin-created orders (Messenger/phone/custom) never reach Meta.
 * Uses the order's eventId so it de-duplicates with the browser Pixel Purchase on the thank-you page.
 */
export async function sendPurchaseCapi(orderId: string) {
  const o = await db.order.findUnique({ where: { id: orderId }, include: { items: true, bundleTier: { select: { label: true } } } });
  if (!o || o.source !== 'STOREFRONT' || o.capiSentAt) return;
  const ok = o.paymentMethod === 'COD' || o.paymentMethod === 'BKASH' || o.paymentMethod === 'NAGAD' || o.paymentStatus === 'PAID';
  if (!ok) return;
  const r = await sendCapi({
    event: 'Purchase', eventId: o.eventId, url: o.sourceUrl || undefined, time: Math.floor(o.createdAt.getTime() / 1000),
    user: { email: o.email, phone: o.phone, name: o.customerName, city: o.district, externalId: o.phone, fbp: o.fbp, fbc: o.fbc, ip: o.clientIp, ua: o.userAgent },
    custom: {
      currency: 'BDT', value: o.total, content_type: 'product', order_id: o.number,
      content_ids: o.items.map((i) => i.productId || i.id),
      contents: o.items.map((i) => ({ id: i.productId || i.id, quantity: i.qty, item_price: i.unitPrice })),
      num_items: o.items.reduce((s, i) => s + i.qty, 0),
      ...(o.landingPageId ? { landing_page_id: o.landingPageId } : {}),
      ...(o.bundleTierId ? { tier_id: o.bundleTierId, tier_label: o.bundleTier?.label ?? '' } : {}),
    },
  });
  if ('ok' in r && r.ok) await db.order.update({ where: { id: o.id }, data: { capiSentAt: new Date() } });
}
