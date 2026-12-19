'use client';

type OrderItem = {
  id: string;
  name: string;
  variantName: string;
  sku: string;
  qty: number;
  unitPrice: number;
};

type Order = {
  id: string;
  number: string;
  customerName: string;
  phone: string;
  address: string;
  area: string;
  district: string;
  paymentMethod: string;
  total: number;
  notes: string;
  items: OrderItem[];
};

export default function PrintClient({ orders }: { orders: Order[] }) {
  return (
    <div className="min-h-screen bg-white p-4 text-black">
      <div className="mb-4 flex items-center gap-3 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded bg-black px-4 py-2 text-sm font-medium text-white"
        >
          Print Labels / Invoices
        </button>
        <span className="text-sm text-neutral-600">
          {orders.length} order(s) loaded
        </span>
      </div>

      {orders.length === 0 ? (
        <p className="text-sm text-neutral-600">No orders found for these IDs.</p>
      ) : (
        <div className="space-y-6">
          {orders.map((o) => (
            <section
              key={o.id}
              className="mx-auto w-full max-w-[420px] rounded border border-neutral-300 p-4 break-after-page"
            >
              <div className="flex items-start justify-between border-b pb-2">
                <div>
                  <p className="text-xs uppercase tracking-wider text-neutral-500">
                    Baby Nest
                  </p>
                  <h1 className="text-lg font-bold">{o.number}</h1>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold">{o.paymentMethod}</p>
                  <p className="text-base font-bold">৳{o.total}</p>
                </div>
              </div>

              <div className="mt-2 text-xs leading-relaxed">
                <p className="font-semibold">{o.customerName}</p>
                <p>{o.phone}</p>
                <p>
                  {o.address}
                  {o.area ? `, ${o.area}` : ''}
                  {o.district ? `, ${o.district}` : ''}
                </p>
              </div>

              <table className="mt-3 w-full border-t text-xs">
                <thead>
                  <tr className="border-b text-left text-neutral-500">
                    <th className="py-1">Item</th>
                    <th className="py-1 text-right">Qty</th>
                    <th className="py-1 text-right">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((it) => (
                    <tr key={it.id} className="border-b border-dashed">
                      <td className="py-1 pr-2">
                        {it.name}
                        {it.variantName ? ` (${it.variantName})` : ''}
                      </td>
                      <td className="py-1 text-right">{it.qty}</td>
                      <td className="py-1 text-right">৳{it.unitPrice * it.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {o.notes ? (
                <p className="mt-2 text-[11px] text-neutral-600">Note: {o.notes}</p>
              ) : null}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
