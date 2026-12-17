import 'server-only';
import { getSetting } from '../settings';
import type { Order, CourierProvider } from '@prisma/client';

export type BookResult = { consignmentId: string; trackingCode: string; status: string };
export type TrackResult = { status: string; mapped: 'DELIVERED' | 'RETURNED' | null };

async function http(url: string, init: RequestInit & { json?: unknown } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const headers: Record<string, string> = { Accept: 'application/json', ...(init.headers as Record<string, string>) };
    let body = init.body;
    if (init.json !== undefined) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(init.json); }
    const res = await fetch(url, { ...init, headers, body, signal: ctrl.signal, cache: 'no-store' });
    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 300) }; }
    return { ok: res.ok, status: res.status, data };
  } catch (e) {
    throw new Error(`Courier API unreachable: ${(e as Error).message}`);
  } finally {
    clearTimeout(t);
  }
}

const mapStatus = (s: string): 'DELIVERED' | 'RETURNED' | null => {
  const t = s.toLowerCase();
  if (/partial/.test(t)) return null;
  if (/(^|[^a-z])delivered(?!_approval)/.test(t) && !/approval/.test(t)) return 'DELIVERED';
  if (/return|cancel/.test(t) && !/approval/.test(t)) return 'RETURNED';
  return null;
};

const collectAmount = (o: Order) => (o.paymentStatus === 'PAID' ? 0 : o.total);
const MOCK_FLOW = ['Booked', 'Picked up', 'In transit', 'Out for delivery', 'Delivered'];

export async function bookParcel(order: Order, provider: CourierProvider): Promise<BookResult> {
  const cfg = await getSetting('couriers');
  const note = order.notes || '';
  const address = [order.address, order.area, order.district].filter(Boolean).join(', ');

  if (provider === 'MOCK') {
    const id = `MOCK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    return { consignmentId: id, trackingCode: id, status: MOCK_FLOW[0] };
  }

  if (provider === 'STEADFAST') {
    const c = cfg.steadfast;
    if (!c.enabled || !c.apiKey || !c.secretKey) throw new Error('Steadfast is not configured (Admin → Couriers).');
    const r = await http(`${c.baseUrl.replace(/\/$/, '')}/create_order`, {
      method: 'POST',
      headers: { 'Api-Key': c.apiKey, 'Secret-Key': c.secretKey },
      json: {
        invoice: order.number, recipient_name: order.customerName, recipient_phone: order.phone,
        recipient_address: address, cod_amount: collectAmount(order), note,
      },
    });
    const cons = r.data?.consignment;
    if (!r.ok || !cons) throw new Error(`Steadfast: ${r.data?.errors ? JSON.stringify(r.data.errors) : r.data?.message || 'request failed (' + r.status + ')'}`);
    return { consignmentId: String(cons.consignment_id), trackingCode: String(cons.tracking_code || ''), status: String(cons.status || 'in_review') };
  }

  if (provider === 'PATHAO') {
    const c = cfg.pathao;
    if (!c.enabled || !c.clientId || !c.clientSecret || !c.username || !c.password || !c.storeId) throw new Error('Pathao is not fully configured (Admin → Couriers).');
    const token = await pathaoToken(c);
    const r = await http(`${c.baseUrl.replace(/\/$/, '')}/aladdin/api/v1/orders`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` },
      json: {
        store_id: Number(c.storeId), merchant_order_id: order.number, recipient_name: order.customerName,
        recipient_phone: order.phone, recipient_address: address, delivery_type: 48, item_type: 2,
        special_instruction: note, item_quantity: 1, item_weight: 0.5, amount_to_collect: collectAmount(order),
      },
    });
    const d = r.data?.data;
    if (!r.ok || !d?.consignment_id) throw new Error(`Pathao: ${r.data?.message || 'request failed (' + r.status + ')'}`);
    return { consignmentId: String(d.consignment_id), trackingCode: String(d.consignment_id), status: String(d.order_status || 'Pending') };
  }

  if (provider === 'REDX') {
    const c = cfg.redx;
    if (!c.enabled || !c.accessToken) throw new Error('RedX is not configured (Admin → Couriers).');
    const base = c.baseUrl.replace(/\/$/, '');
    const headers = { 'API-ACCESS-TOKEN': `Bearer ${c.accessToken}` };
    const areas = await http(`${base}/areas?district_name=${encodeURIComponent(order.district || 'Dhaka')}`, { headers });
    const list: { id: number; name: string }[] = areas.data?.areas || [];
    const hit = list.find((a) => a.name.toLowerCase() === (order.area || '').toLowerCase()) || list[0];
    if (!hit) throw new Error('RedX: could not find a delivery area. Enter the customer area/thana on the order.');
    const r = await http(`${base}/parcel`, {
      method: 'POST', headers,
      json: {
        customer_name: order.customerName, customer_phone: order.phone, delivery_area: hit.name, delivery_area_id: hit.id,
        customer_address: address, merchant_invoice_id: order.number, cash_collection_amount: String(collectAmount(order)),
        parcel_weight: 500, value: order.subtotal, instruction: note,
        ...(c.pickupStoreId ? { pickup_store_id: Number(c.pickupStoreId) } : {}),
      },
    });
    if (!r.ok || !r.data?.tracking_id) throw new Error(`RedX: ${r.data?.message || 'request failed (' + r.status + ')'}`);
    return { consignmentId: String(r.data.tracking_id), trackingCode: String(r.data.tracking_id), status: 'Booked' };
  }
  throw new Error('Choose a courier first.');
}

let pathaoCache: { token: string; exp: number; key: string } | null = null;
async function pathaoToken(c: { baseUrl: string; clientId: string; clientSecret: string; username: string; password: string }) {
  const key = `${c.baseUrl}|${c.clientId}|${c.username}`;
  if (pathaoCache && pathaoCache.key === key && pathaoCache.exp > Date.now() + 60000) return pathaoCache.token;
  const r = await http(`${c.baseUrl.replace(/\/$/, '')}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    json: { client_id: c.clientId, client_secret: c.clientSecret, username: c.username, password: c.password, grant_type: 'password' },
  });
  if (!r.ok || !r.data?.access_token) throw new Error(`Pathao auth failed: ${r.data?.message || r.status}`);
  pathaoCache = { token: r.data.access_token, exp: Date.now() + (Number(r.data.expires_in) || 3600) * 1000, key };
  return pathaoCache.token;
}

export async function trackParcel(order: Order): Promise<TrackResult> {
  const cfg = await getSetting('couriers');
  const id = order.consignmentId;
  if (!id) throw new Error('This order has no courier booking yet.');

  if (order.courier === 'MOCK') {
    const i = Math.min(MOCK_FLOW.indexOf(order.courierStatus) + 1, MOCK_FLOW.length - 1);
    const s = MOCK_FLOW[Math.max(i, 0)];
    return { status: s, mapped: s === 'Delivered' ? 'DELIVERED' : null };
  }
  if (order.courier === 'STEADFAST') {
    const c = cfg.steadfast;
    const r = await http(`${c.baseUrl.replace(/\/$/, '')}/status_by_cid/${encodeURIComponent(id)}`, { headers: { 'Api-Key': c.apiKey, 'Secret-Key': c.secretKey } });
    if (!r.ok) throw new Error(`Steadfast: status request failed (${r.status})`);
    const s = String(r.data?.delivery_status || 'unknown');
    return { status: s, mapped: mapStatus(s) };
  }
  if (order.courier === 'PATHAO') {
    const c = cfg.pathao;
    const token = await pathaoToken(c);
    const r = await http(`${c.baseUrl.replace(/\/$/, '')}/aladdin/api/v1/orders/${encodeURIComponent(id)}/info`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) throw new Error(`Pathao: status request failed (${r.status})`);
    const s = String(r.data?.data?.order_status || 'Unknown');
    return { status: s, mapped: mapStatus(s) };
  }
  if (order.courier === 'REDX') {
    const c = cfg.redx;
    const r = await http(`${c.baseUrl.replace(/\/$/, '')}/parcel/track/${encodeURIComponent(id)}`, { headers: { 'API-ACCESS-TOKEN': `Bearer ${c.accessToken}` } });
    if (!r.ok) throw new Error(`RedX: status request failed (${r.status})`);
    const msgs: string[] = (r.data?.tracking || []).map((t: any) => String(t.message_en || ''));
    const last = msgs[msgs.length - 1] || 'Unknown';
    return { status: last, mapped: mapStatus(msgs.join(' | ')) };
  }
  throw new Error('Unsupported courier.');
}

export async function enabledCouriers() {
  const c = await getSetting('couriers');
  return [
    ...(c.mock.enabled ? ['MOCK'] : []),
    ...(c.steadfast.enabled ? ['STEADFAST'] : []),
    ...(c.pathao.enabled ? ['PATHAO'] : []),
    ...(c.redx.enabled ? ['REDX'] : []),
  ] as CourierProvider[];
}
