'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { guard } from './_guard';

const when = z.string().trim().optional().transform((v) => (v ? new Date(`${v.length === 16 ? v + ':00' : v}+06:00`) : null)); // entered in Bangladesh time
const schema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(3, 'Code must be at least 3 characters').max(30).transform((c) => c.toUpperCase().replace(/\s+/g, '')).refine((c) => /^[A-Z0-9_-]+$/.test(c), 'Use only letters, numbers, - and _'),
  title: z.string().trim().max(80).default(''),
  type: z.enum(['PERCENT', 'FIXED', 'FREE_SHIPPING', 'SHIPPING_FIXED']),
  value: z.coerce.number().int().min(0).max(1_000_000).default(0),
  maxDiscount: z.coerce.number().int().min(0).default(0),
  minSubtotal: z.coerce.number().int().min(0).default(0),
  scope: z.enum(['ALL', 'PRODUCTS', 'CATEGORIES', 'BRANDS']).default('ALL'),
  targetIds: z.array(z.string()).default([]),
  startsAt: when, endsAt: when,
  usageLimit: z.coerce.number().int().min(0).default(0),
  perCustomerLimit: z.coerce.number().int().min(0).default(0),
  firstOrderOnly: z.boolean().default(false),
  showOnStore: z.boolean().default(false),
  active: z.boolean().default(true),
});

export async function saveCoupon(input: unknown) {
  return guard('coupons.manage', async () => {
    const p = schema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const { id, ...d } = p.data;
    if (d.type === 'PERCENT' && (d.value < 1 || d.value > 100)) throw new Error('Percentage must be between 1 and 100.');
    if ((d.type === 'FIXED' || d.type === 'SHIPPING_FIXED') && d.value < 1) throw new Error('Enter the discount amount in taka.');
    if (d.scope !== 'ALL' && !d.targetIds.length) throw new Error(`Pick at least one ${d.scope === 'PRODUCTS' ? 'product' : d.scope === 'CATEGORIES' ? 'category' : 'sub-brand'}.`);
    if (d.startsAt && d.endsAt && d.endsAt <= d.startsAt) throw new Error('End date must be after the start date.');
    const data = { ...d, targetIds: d.scope === 'ALL' ? [] : d.targetIds, value: d.type === 'FREE_SHIPPING' ? 0 : d.value, maxDiscount: d.type === 'PERCENT' ? d.maxDiscount : 0 };
    if (id) await db.coupon.update({ where: { id }, data });
    else await db.coupon.create({ data });
    return {};
  });
}
export async function toggleCoupon(id: string, active: boolean) { return guard('coupons.manage', async () => { await db.coupon.update({ where: { id }, data: { active } }); return {}; }); }
export async function deleteCoupon(id: string) { return guard('coupons.manage', async () => { await db.coupon.delete({ where: { id } }); return {}; }); }
