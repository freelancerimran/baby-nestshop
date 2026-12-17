import { NextResponse } from 'next/server';
import { confirmSslPayment } from '@/lib/sslcommerz';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  const tran = String(f?.get('tran_id') || '');
  const val = String(f?.get('val_id') || '');
  if (tran && val) await confirmSslPayment(val, tran).catch(() => null);
  return NextResponse.json({ ok: true });
}
