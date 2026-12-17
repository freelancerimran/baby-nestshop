import clsx, { type ClassValue } from 'clsx';

export const cn = (...v: ClassValue[]) => clsx(v);

export const money = (n: number | null | undefined) => '৳' + Math.round(n ?? 0).toLocaleString('en-US');
export const num = (n: number | null | undefined) => Math.round(n ?? 0).toLocaleString('en-US');
export const pct = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : '0.0') + '%';

export const dt = (d: Date | string | null | undefined) =>
  d
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(d))
    : '—';
export const dOnly = (d: Date | string | null | undefined) =>
  d ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'Asia/Dhaka' }).format(new Date(d)) : '—';

export function slugify(s: string) {
  const out = s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9ঀ-৿]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return out || 'item';
}

export function discountPct(price: number, compare?: number | null) {
  if (!compare || compare <= price) return 0;
  return Math.round(((compare - price) / compare) * 100);
}

/** Normalise a Bangladeshi mobile number to 01XXXXXXXXX when possible. */
export function normalizePhone(raw: string) {
  const d = (raw || '').replace(/[^\d+]/g, '');
  const digits = d.replace(/^\+/, '');
  if (digits.startsWith('8801') && digits.length === 13) return '0' + digits.slice(3);
  if (digits.startsWith('01') && digits.length === 11) return digits;
  return digits;
}
export const isBdPhone = (p: string) => /^01[3-9]\d{8}$/.test(p);

export function toInt(v: unknown, fallback = 0) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? n : fallback;
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
}

export const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'] as const;
export const PAYMENT_LABEL: Record<string, string> = {
  COD: 'Cash on Delivery', BKASH: 'bKash (personal)', NAGAD: 'Nagad (personal)', SSLCOMMERZ: 'SSLCommerz', EPAY: 'ePay',
};
export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  UNPAID: 'Unpaid', PENDING_VERIFICATION: 'Verification pending', PAID: 'Paid', FAILED: 'Failed', REFUNDED: 'Refunded',
};
export const CHANNELS = ['WEBSITE', 'MESSENGER', 'WHATSAPP', 'PHONE', 'OTHER'] as const;
