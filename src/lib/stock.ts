import type { Prisma } from '@prisma/client';

export type Tx = Prisma.TransactionClient;

/** Applies a signed stock change on a variant and writes an audit row. Throws if stock would go below zero. */
export async function adjustStockTx(
  tx: Tx,
  a: { variantId: string; delta: number; reason: string; note?: string; refType?: string; refId?: string; userId?: string | null },
) {
  const v = await tx.variant.findUnique({ where: { id: a.variantId }, select: { stock: true } });
  if (!v) throw new Error('Variant not found.');
  const after = v.stock + a.delta;
  if (after < 0) throw new Error('Stock cannot go below zero.');
  const r = await tx.variant.updateMany({ where: { id: a.variantId, stock: v.stock }, data: { stock: after } });
  if (r.count !== 1) throw new Error('Stock changed while saving. Please try again.');
  await tx.stockAdjustment.create({
    data: {
      variantId: a.variantId, delta: a.delta, before: v.stock, after, reason: a.reason, note: a.note ?? '',
      refType: a.refType ?? 'MANUAL', refId: a.refId, userId: a.userId ?? null,
    },
  });
  return after;
}

export type StockState = 'OUT' | 'LOW' | 'OK';
export const stockState = (stock: number, lowAt: number): StockState => (stock <= 0 ? 'OUT' : stock <= lowAt ? 'LOW' : 'OK');
