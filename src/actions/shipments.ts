'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { adjustStockTx, type Tx } from '@/lib/stock';
import { landedCosts } from '@/lib/finance';
import { guard } from './_guard';

const schema = z.object({
  id: z.string().optional(),
  ref: z.string().trim().min(1, 'Reference is required').max(60),
  supplier: z.string().trim().min(1, 'Supplier is required').max(120),
  source: z.string().trim().max(120).default(''),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a date'),
  status: z.enum(['DRAFT', 'ORDERED']),
  shippingCost: z.number().int().min(0).default(0),
  otherCost: z.number().int().min(0).default(0),
  notes: z.string().max(1000).default(''),
  items: z.array(z.object({ variantId: z.string().min(1), qty: z.number().int().min(1, 'Quantity must be at least 1'), unitCost: z.number().int().min(0) })).min(1, 'Add at least one product'),
  receiveNow: z.boolean().default(false),
});

async function receiveTx(tx: Tx, id: string, userId: string) {
  const s = await tx.shipment.findUnique({ where: { id }, include: { items: true } });
  if (!s) throw new Error('Shipment not found.');
  // atomic status flip prevents receiving twice
  const flip = await tx.shipment.updateMany({ where: { id, status: { in: ['DRAFT', 'ORDERED'] } }, data: { status: 'RECEIVED', receivedAt: new Date() } });
  if (flip.count !== 1) throw new Error('This shipment was already received or cancelled.');
  const landed = landedCosts(s.items, s.shippingCost + s.otherCost);
  for (let i = 0; i < s.items.length; i++) {
    const it = s.items[i];
    const v = await tx.variant.findUnique({ where: { id: it.variantId }, select: { stock: true, costPrice: true } });
    if (!v) throw new Error('A product in this shipment no longer exists.');
    const newCost = v.stock > 0 ? Math.round((v.stock * v.costPrice + it.qty * landed[i]) / (v.stock + it.qty)) : landed[i];
    await tx.variant.update({ where: { id: it.variantId }, data: { costPrice: newCost } });
    await tx.shipmentItem.update({ where: { id: it.id }, data: { landedUnitCost: landed[i] } });
    await adjustStockTx(tx, { variantId: it.variantId, delta: it.qty, reason: 'Shipment received', note: s.ref, refType: 'SHIPMENT', refId: s.id, userId });
  }
}

export async function saveShipment(input: unknown) {
  return guard('shipments.manage', async (u) => {
    const p = schema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0]?.message || 'Invalid shipment');
    const d = p.data;
    const id = await db.$transaction(async (tx) => {
      if (d.id) {
        const cur = await tx.shipment.findUnique({ where: { id: d.id } });
        if (!cur) throw new Error('Shipment not found.');
        if (cur.status === 'RECEIVED' || cur.status === 'CANCELLED') throw new Error('Received or cancelled shipments cannot be edited.');
      }
      const data = { ref: d.ref, supplier: d.supplier, source: d.source, date: new Date(`${d.date}T00:00:00+06:00`), status: d.status, shippingCost: d.shippingCost, otherCost: d.otherCost, notes: d.notes };
      let sid = d.id;
      if (sid) {
        await tx.shipment.update({ where: { id: sid }, data });
        await tx.shipmentItem.deleteMany({ where: { shipmentId: sid } });
      } else {
        sid = (await tx.shipment.create({ data })).id;
      }
      await tx.shipmentItem.createMany({ data: d.items.map((i) => ({ shipmentId: sid!, variantId: i.variantId, qty: i.qty, unitCost: i.unitCost })) });
      if (d.receiveNow) await receiveTx(tx, sid, u.id);
      return sid;
    }, { timeout: 20000 });
    return { id };
  });
}

export async function receiveShipment(id: string) {
  return guard('shipments.manage', async (u) => { await db.$transaction((tx) => receiveTx(tx, id, u.id), { timeout: 20000 }); return {}; });
}

export async function cancelShipment(id: string) {
  return guard('shipments.manage', async () => {
    const r = await db.shipment.updateMany({ where: { id, status: { in: ['DRAFT', 'ORDERED'] } }, data: { status: 'CANCELLED' } });
    if (r.count !== 1) throw new Error('Only draft or ordered shipments can be cancelled.');
    return {};
  });
}

export async function deleteShipment(id: string) {
  return guard('shipments.manage', async () => {
    const r = await db.shipment.deleteMany({ where: { id, status: { in: ['DRAFT', 'CANCELLED'] } } });
    if (r.count !== 1) throw new Error('Only draft or cancelled shipments can be deleted.');
    return {};
  });
}
