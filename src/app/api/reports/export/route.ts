import { NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { getUser } from '@/lib/auth';
import { can } from '@/lib/permissions';
import { resolveRange, dayKey } from '@/lib/dates';
import { buildReport } from '@/lib/reports';

export const runtime = 'nodejs';

const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s; // neutralise spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(req: Request) {
  const u = await getUser();
  if (!u || !can(u, 'reports.view')) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const { preset, from, to } = resolveRange(sp.get('preset') || undefined, sp.get('from') || undefined, sp.get('to') || undefined);
  const r = await buildReport(from, to);
  const format = sp.get('format') === 'xlsx' ? 'xlsx' : 'csv';
  const label = `${dayKey(from)}_to_${dayKey(new Date(to.getTime() - 1))}`;
  const t = r.totals;

  const summary: [string, string | number][] = [
    ['Period', `${dayKey(from)} to ${dayKey(new Date(to.getTime() - 1))} (${preset})`],
    ['Orders (excl. cancelled/returned)', t.orders], ['Total revenue (BDT)', t.revenue], ['Net sales (BDT)', t.netSales],
    ['Cost of goods (BDT)', t.cogs], ['Gross profit (BDT)', t.grossProfit], ['Gross margin %', Number(t.margin.toFixed(1))],
    ['Average order value (BDT)', Math.round(t.aov)], ['Shipping charged (BDT)', t.shipping], ['Discounts (BDT)', t.discounts],
    ['Purchases received (BDT)', t.purchases], ['Delivery rate %', Number(t.deliveryRate.toFixed(1))],
  ];
  const statusRows = Object.entries(r.statusCounts);
  const orderHead = ['Order', 'Date', 'Source', 'Channel', 'Status', 'Payment', 'Payment status', 'TrxID', 'Customer', 'Phone', 'District', 'Subtotal', 'Discount', 'Shipping', 'Total', 'Courier', 'Tracking'];
  const orderRows = r.orders.map((o) => [
    o.number, dayKey(o.createdAt), o.source, o.channel, o.status, o.paymentMethod, o.paymentStatus, o.trxId, o.customerName, o.phone, o.district,
    o.subtotal, o.discount, o.shippingFee, o.total, o.courier, o.trackingCode,
  ]);

  if (format === 'csv') {
    const lines: unknown[][] = [
      ['BabyNest report'], ...summary, [], ['Status', 'Orders'], ...statusRows, [], ['Date', 'Orders', 'Revenue', 'Gross profit'],
      ...r.daily.map((d) => [d.date, d.orders, d.revenue, Math.round(d.profit)]), [], orderHead, ...orderRows,
    ];
    const csv = '﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\n');
    return new NextResponse(csv, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="babynest-report-${label}.csv"` } });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'BabyNest';
  const s1 = wb.addWorksheet('Summary');
  s1.columns = [{ width: 38 }, { width: 28 }];
  summary.forEach((row) => s1.addRow(row));
  s1.addRow([]); s1.addRow(['Status', 'Orders']).font = { bold: true };
  statusRows.forEach((row) => s1.addRow(row));
  s1.getColumn(1).font = { bold: true };
  const s2 = wb.addWorksheet('Daily');
  s2.addRow(['Date', 'Orders', 'Revenue', 'Gross profit']).font = { bold: true };
  r.daily.forEach((d) => s2.addRow([d.date, d.orders, d.revenue, Math.round(d.profit)]));
  s2.columns = [{ width: 14 }, { width: 10 }, { width: 14 }, { width: 14 }];
  const s3 = wb.addWorksheet('Orders');
  s3.addRow(orderHead).font = { bold: true };
  orderRows.forEach((row) => s3.addRow(row));
  s3.columns = orderHead.map((h) => ({ width: Math.max(12, h.length + 4) }));
  const s4 = wb.addWorksheet('Top products');
  s4.addRow(['Product', 'Units', 'Revenue', 'Gross profit']).font = { bold: true };
  r.topProducts.forEach((p) => s4.addRow([p.name, p.qty, p.revenue, p.profit]));
  s4.columns = [{ width: 40 }, { width: 10 }, { width: 14 }, { width: 14 }];
  const buf = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="babynest-report-${label}.xlsx"`,
    },
  });
}
