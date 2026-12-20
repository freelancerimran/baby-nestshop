import { NextResponse } from 'next/server';
import { cookies, headers } from 'next/headers';
import { sendCapi } from '@/lib/meta';

export const runtime = 'nodejs';
const ALLOWED = new Set(['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout', 'Search', 'AddPaymentInfo']);

// Storefront browsing events -> Meta Conversions API. Purchase is sent server-side from the order itself.
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  if (!b || !ALLOWED.has(b.event) || typeof b.eventId !== 'string') return NextResponse.json({ ok: false }, { status: 400 });
  let path = '';
  let preview = false;
  try { const u = new URL(b.url); path = u.pathname; preview = u.searchParams.has('preview'); } catch { /* ignore */ }
  if (path.startsWith('/admin') || path.startsWith('/api') || preview) return NextResponse.json({ ok: false }, { status: 400 });

  const ck = cookies();
  const h = headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || '';
  await sendCapi({
    event: b.event, eventId: b.eventId.slice(0, 80), url: b.url,
    user: { fbp: ck.get('_fbp')?.value, fbc: ck.get('_fbc')?.value, ip, ua: h.get('user-agent') || '' },
    custom: b.data && typeof b.data === 'object' ? b.data : undefined,
  });
  return NextResponse.json({ ok: true });
}
