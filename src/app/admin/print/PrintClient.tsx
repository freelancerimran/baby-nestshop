'use client';

import { useState } from 'react';

type OrderItem = {
  id: string;
  name: string;
  variantName?: string | null;
  sku?: string | null;
  qty: number;
  unitPrice: number;
};

type Order = {
  id: string;
  number: string;
  createdAt?: string;
  customerName: string;
  phone: string;
  address: string;
  area?: string | null;
  district?: string | null;
  paymentMethod: string;
  paymentStatus?: string;
  total: number;
  subtotal?: number;
  deliveryFee?: number;
  consignmentId?: string | null;
  trackingCode?: string | null;
  courier?: string | null;
  notes?: string | null;
  items: OrderItem[];
};

function formatDate(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function QrBox({ value }: { value: string }) {
  const src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=1&data=${encodeURIComponent(
    value
  )}`;

  return (
    <img
      src={src}
      alt={`QR ${value}`}
      className="h-[88px] w-[88px] border border-black object-contain"
    />
  );
}

export default function PrintClient({ orders }: { orders: Order[] }) {
  const [paper, setPaper] = useState<'4x6' | 'a4'>('4x6');

  return (
    <div className="min-h-screen bg-neutral-200 p-4 font-sans text-black print:bg-white print:p-0">
      <style>{`
        @page {
          size: ${paper === '4x6' ? '100mm 150mm' : 'A4 portrait'};
          margin: ${paper === '4x6' ? '0mm' : '8mm'};
        }
      `}</style>

      <div className="mx-auto mb-4 flex max-w-[420px] flex-wrap items-center justify-between gap-2 rounded bg-white p-3 shadow print:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded bg-black px-4 py-2 text-xs font-bold uppercase tracking-wide text-white"
          >
            Print ({orders.length})
          </button>
          <select
            value={paper}
            onChange={(e) => setPaper(e.target.value as '4x6' | 'a4')}
            className="rounded border border-neutral-300 px-2 py-1.5 text-xs font-medium"
          >
            <option value="4x6">Label 100×150mm</option>
            <option value="a4">A4</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 print:gap-0">
        {orders.map((o) => {
          const productTotal = o.items.reduce(
            (sum, it) => sum + it.unitPrice * it.qty,
            0
          );
          const codAmount =
            o.paymentStatus === 'PAID' ? 0 : Number(o.total ?? productTotal);
          const consignment =
            o.consignmentId?.trim() || o.trackingCode?.trim() || o.number;

          return (
            <section
              key={o.id}
              className="min-h-[148mm] w-[100mm] bg-white p-[5mm] text-black [break-after:page] last:[break-after:auto]"
            >
              {/* Top QR + Brand */}
              <div className="flex items-start justify-between border-b-2 border-black pb-2.5">
                <div className="flex items-start gap-2.5">
                  <QrBox value={consignment || o.number} />
                  <div className="pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <img
                        src="/logo.png"
                        alt="Baby Nest"
                        className="h-4 w-4 object-contain"
                      />
                      <span className="text-[16px] font-black leading-none tracking-tight">
                        BABY NEST
                      </span>
                    </div>
                    <div className="mt-1 text-[8.5px] font-bold uppercase tracking-wider text-neutral-700">
                      BABY BOOKS &amp; TOYS
                    </div>
                  </div>
                </div>
                <span className="border border-black px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider">
                  PARCEL
                </span>
              </div>

              {/* Order ID & Date */}
              <div className="grid grid-cols-2 border-b border-black py-1.5 text-[9.5px]">
                <div>
                  <div className="text-[7.5px] font-bold uppercase text-neutral-600">
                    ORDER ID
                  </div>
                  <div className="font-mono text-[10px] font-extrabold">
                    {o.number}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[7.5px] font-bold uppercase text-neutral-600">
                    DATE
                  </div>
                  <div className="font-bold">{formatDate(o.createdAt)}</div>
                </div>
              </div>

              {/* FROM & TO */}
              <div className="grid grid-cols-12 border-b border-black py-2 text-[9.5px] leading-snug">
                <div className="col-span-4 border-r border-neutral-300 pr-2">
                  <div className="text-[7.5px] font-bold uppercase text-neutral-600">
                    FROM
                  </div>
                  <div className="font-extrabold">Baby Nest</div>
                  <div>Bangladesh</div>
                </div>
                <div className="col-span-8 pl-2">
                  <div className="text-[7.5px] font-bold uppercase text-neutral-600">
                    TO
                  </div>
                  <div className="font-extrabold">{o.customerName}</div>
                  <div className="font-mono font-bold">{o.phone}</div>
                  <div>{o.address}</div>
                  {(o.area || o.district) && (
                    <div className="font-semibold">
                      {[o.area, o.district].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
              </div>

              {/* PRODUCTS */}
              <div className="pt-1.5">
                <div className="mb-1 text-[8px] font-black uppercase tracking-wider">
                  PRODUCTS
                </div>
                <table className="w-full border-collapse text-[8.8px]">
                  <thead>
                    <tr className="border-y border-black text-left font-extrabold">
                      <th className="py-1">PRODUCT</th>
                      <th className="w-9 py-1 text-center">QTY</th>
                      <th className="w-12 py-1 text-right">UNIT</th>
                      <th className="w-13 py-1 text-right">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.items.map((it) => (
                      <tr key={it.id} className="border-b border-neutral-300">
                        <td className="py-1 pr-1 font-semibold">
                          {it.name}
                          {it.variantName ? ` (${it.variantName})` : ''}
                        </td>
                        <td className="py-1 text-center font-bold">{it.qty}</td>
                        <td className="py-1 text-right">{it.unitPrice}</td>
                        <td className="py-1 text-right font-bold">
                          {it.unitPrice * it.qty}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-1.5 space-y-0.5 text-[9.5px]">
                  <div className="flex justify-between font-semibold">
                    <span>Product Total</span>
                    <span className="font-bold">{productTotal}</span>
                  </div>
                  <div className="flex justify-between border-y border-black py-1 text-[10.5px] font-black">
                    <span>COD AMOUNT</span>
                    <span>{codAmount}</span>
                  </div>
                </div>
              </div>

              {/* CONSIGNMENT ID */}
              <div className="mt-2.5 border-2 border-black px-2 py-1.5 text-center">
                <div className="text-[7.5px] font-bold uppercase tracking-widest text-neutral-700">
                  CONSIGNMENT ID
                </div>
                <div className="font-mono text-[13px] font-black tracking-wider">
                  {consignment}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-3 text-center text-[7.5px] font-bold uppercase tracking-wider text-neutral-700">
                <div>THANK YOU FOR SHOPPING WITH BABY NEST</div>
                <div className="mt-0.5">
                  WE APPRECIATE YOUR TRUST &amp; SUPPORT
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
