import 'server-only';
import { NextResponse } from 'next/server';
import { db } from './db';
import { confirmSslPayment, failSslPayment, siteUrl } from './sslcommerz';

/** Shared handler for SSLCommerz success / fail / cancel redirects (the gateway may use GET or POST). */
export async function sslCallback(req: Request, kind: 'success' | 'fail' | 'cancel') {
  let tran = '', val = '';
  if (req.method === 'POST') {
    const f = await req.formData().catch(() => null);
    tran = String(f?.get('tran_id') || ''); val = String(f?.get('val_id') || '');
  } else {
    const sp = new URL(req.url).searchParams;
    tran = sp.get('tran_id') || ''; val = sp.get('val_id') || '';
  }
  if (kind === 'success') { if (val) await confirmSslPayment(val, tran).catch(() => null); }
  else await failSslPayment(tran, kind === 'cancel' ? 'was cancelled by the customer' : 'failed').catch(() => null);
  const o = tran ? await db.order.findUnique({ where: { number: tran }, select: { number: true, publicToken: true } }) : null;
  const dest = o ? `/order/${o.number}?k=${o.publicToken}` : '/cart';
  return NextResponse.redirect(new URL(dest, siteUrl()), 303);
}
