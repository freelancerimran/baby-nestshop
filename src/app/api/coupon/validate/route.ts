import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { computeShipping } from '@/lib/orders';
import { evaluateCoupon } from '@/lib/coupons';
import { normalizePhone } from '@/lib/utils';

export const runtime = 'nodejs';

const schema = z.object({
  code: z.string().trim().min(1).max(40),
  items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1).max(50) })).min(1).max(60),
  district: z.string().trim().max(60).optional(),
  phone: z.string().trim().max(20).optional(),
});

/** Preview only — the checkout API re-validates the coupon when the order is placed. */
export async function POST(req: Request) {
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: 'Enter a coupon code.' }, { status: 400 });
  const b = p.data;
  const variants = await db.variant.findMany({ where: { id: { in: b.items.map((i) => i.variantId) }, active: true }, include: { product: true } });
  const qty = new Map<string, number>();
  b.items.forEach((i) => qty.set(i.variantId, (qty.get(i.variantId) ?? 0) + i.qty));
  const lines = variants.map((v) => ({ productId: v.productId, categoryId: v.product.categoryId, brandId: v.product.brandId, unit: v.price, qty: qty.get(v.id) ?? 0 }));
  if (!lines.length) return NextResponse.json({ error: 'Your cart is empty.' }, { status: 400 });
  const subtotal = lines.reduce((s, l) => s + l.unit * l.qty, 0);
  const shipping = b.district ? await computeShipping(subtotal, b.district) : 0;
  try {
    const r = await evaluateCoupon(b.code, lines, { shipping, phone: b.phone ? normalizePhone(b.phone) : '' });
    return NextResponse.json({ ok: true, code: r.coupon.code, label: r.label, type: r.coupon.type, discount: r.discount, shippingDiscount: r.shippingDiscount, needsDistrict: r.coupon.type.includes('SHIPPING') && !b.district });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
