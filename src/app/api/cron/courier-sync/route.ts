import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { syncShippedOrders } from '@/lib/courier-sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorised(req: Request) {
  const secret = process.env.CRON_SECRET || '';
  if (!secret) return false;
  const url = new URL(req.url);
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('key') || '';
  const a = Buffer.from(given); const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called by Vercel Cron (sends "Authorization: Bearer $CRON_SECRET"), or by any external scheduler:
//   curl -H "Authorization: Bearer YOUR_SECRET" https://your-domain/api/cron/courier-sync
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return NextResponse.json({ error: 'CRON_SECRET is not set on the server.' }, { status: 503 });
  if (!authorised(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const r = await syncShippedOrders(100);
  return NextResponse.json({ ok: true, ...r });
}
export const POST = GET;
