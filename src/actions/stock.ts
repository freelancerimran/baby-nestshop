'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { adjustStockTx } from '@/lib/stock';
import { guard } from './_guard';

const schema = z.object({
  variantId: z.string().min(1),
  mode: z.enum(['add', 'remove', 'set']),
  qty: z.number().int().min(0),
  reason: z.enum(['Recount', 'Damaged', 'Lost / stolen', 'Returned to stock', 'Correction', 'Sample / gift', 'Other']),
  note: z.string().trim().max(300).default(''),
});

export async function adjustStock(input: unknown) {
  return guard('stock.adjust', async (u) => {
    const p = schema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0]?.message || 'Invalid adjustment');
    const d = p.data;
    if (d.reason === 'Other' && !d.note) throw new Error('Please add a note when the reason is "Other".');
    await db.$transaction(async (tx) => {
      const v = await tx.variant.findUnique({ where: { id: d.variantId }, select: { stock: true } });
      if (!v) throw new Error('Variant not found');
      const delta = d.mode === 'add' ? d.qty : d.mode === 'remove' ? -d.qty : d.qty - v.stock;
      if (delta === 0) throw new Error('No change to apply.');
      await adjustStockTx(tx, { variantId: d.variantId, delta, reason: d.reason, note: d.note, refType: 'MANUAL', userId: u.id });
    });
    return {};
  });
}

export async function setLowStock(variantId: string, lowStockAt: number) {
  return guard('stock.adjust', async () => {
    await db.variant.update({ where: { id: variantId }, data: { lowStockAt: Math.max(0, Math.round(lowStockAt)) } });
    return {};
  });
}
