'use client';
import { useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Minus, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import {
  addNote,
  bookCourier,
  cancelOrderWithReason,
  changePaymentStatus,
  clearCourierBooking,
  deleteOrder,
  getOrderCatalogForEdit,
  syncCourier,
  updateOrderDetails,
  updateOrderItems,
  updateOrderStatus,
  verifyPayment,
} from '@/actions/orders';
import { DISTRICTS } from '@/lib/bd';

export type EditableOrderItem = {
  productId?: string | null;
  variantId?: string | null;
  name: string;
  variantName?: string;
  sku?: string;
  image?: string;
  qty: number;
  unitPrice: number;
  unitCost?: number;
};

export type CatalogVariantOption = {
  variantId: string;
  productId: string;
  label: string;
  sku?: string;
  price: number;
  cost?: number;
  stock?: number;
};

type P = {
  id: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  courier: string;
  consignmentId: string;
  number?: string;
  courierStatus: string;
  subtotal?: number;
  shippingFee?: number;
  discount?: number;
  total?: number;
  items?: EditableOrderItem[];
  catalogVariants?: CatalogVariantOption[];
  customer: { name: string; phone: string; address: string; area: string; district: string; notes: string };
  couriers: string[];
  perms: { edit: boolean; cancel: boolean; verify: boolean; courier: boolean; delete?: boolean };
};

const FLOW = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
const label = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
const PAY_LABEL: Record<string, string> = {
  UNPAID: 'Unpaid',
  PENDING_VERIFICATION: 'Verification pending',
  PAID: 'Paid',
  FAILED: 'Failed / not received',
  REFUNDED: 'Refunded',
};

export function OrderActions(p: P) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [prov, setProv] = useState(p.couriers[0] ?? '');
  const [edit, setEdit] = useState(false);
  const [d, setD] = useState(p.customer);

  const [editItemsOpen, setEditItemsOpen] = useState(false);
  const [draftItems, setDraftItems] = useState<EditableOrderItem[]>(p.items ?? []);
  const [draftShipping, setDraftShipping] = useState<number>(p.shippingFee ?? 0);
  const [draftDiscount, setDraftDiscount] = useState<number>(p.discount ?? 0);
  const [catalog, setCatalog] = useState<CatalogVariantOption[]>(p.catalogVariants ?? []);
  const [catalogQuery, setCatalogQuery] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>(p.catalogVariants?.[0]?.variantId ?? '');

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const closed = ['CANCELLED', 'RETURNED'].includes(p.status);

  useEffect(() => {
    setD(p.customer);
  }, [p.customer]);

  useEffect(() => {
    if (p.catalogVariants?.length) {
      setCatalog(p.catalogVariants);
      setSelectedVariantId((prev) => prev || p.catalogVariants![0].variantId);
    }
  }, [p.catalogVariants]);

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, after?: () => void) => {
    setErr('');
    start(async () => {
      const r = await fn();
      if (!r.ok) setErr(r.error || 'Failed');
      else {
        after?.();
        router.refresh();
      }
    });
  };

  const next = FLOW[FLOW.indexOf(p.status) + 1];

  const filteredCatalog = useMemo(() => {
    const q = catalogQuery.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (v) => v.label.toLowerCase().includes(q) || (v.sku ?? '').toLowerCase().includes(q)
    );
  }, [catalog, catalogQuery]);

  const openItemsModal = () => {
    setErr('');
    setCatalogQuery('');
    setDraftItems(
      (p.items ?? []).map((it) => ({
        productId: it.productId ?? null,
        variantId: it.variantId ?? null,
        name: it.name,
        variantName: it.variantName ?? '',
        sku: it.sku ?? '',
        image: it.image ?? '',
        qty: Math.max(1, Number(it.qty) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
        unitCost: Math.max(0, Number(it.unitCost) || 0),
      }))
    );
    setDraftShipping(Number(p.shippingFee ?? 0));
    setDraftDiscount(Number(p.discount ?? 0));
    setEditItemsOpen(true);

    if (!catalog.length) {
      start(async () => {
        try {
          const res = await getOrderCatalogForEdit();
          const list = Array.isArray(res)
            ? res
            : res && typeof res === 'object' && 'ok' in res && res.ok
              ? ((res as { items?: CatalogVariantOption[]; data?: CatalogVariantOption[]; variants?: CatalogVariantOption[] }).items ??
                (res as { data?: CatalogVariantOption[] }).data ??
                (res as { variants?: CatalogVariantOption[] }).variants ??
                [])
              : [];
          setCatalog(list);
          if (list[0]) setSelectedVariantId((prev) => prev || list[0].variantId);
        } catch {
          // ignore catalog fetch errors
        }
      });
    }
  };

  const changeQty = (idx: number, nextQty: number) => {
    const qty = Math.max(1, Math.floor(Number(nextQty) || 1));
    setDraftItems((prev) => prev.map((x, i) => (i === idx ? { ...x, qty } : x)));
  };

  const changeUnitPrice = (idx: number, nextPrice: number) => {
    const unitPrice = Math.max(0, Math.round(Number(nextPrice) || 0));
    setDraftItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice } : x)));
  };

  const removeItem = (idx: number) => {
    setDraftItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const addCatalogItem = () => {
    const opt = catalog.find((v) => v.variantId === selectedVariantId);
    if (!opt) return;
    setDraftItems((prev) => {
      const idx = prev.findIndex((x) => x.variantId && x.variantId === opt.variantId);
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, qty: x.qty + 1 } : x));
      }
      return [
        ...prev,
        {
          productId: opt.productId,
          variantId: opt.variantId,
          name: opt.label,
          variantName: '',
          sku: opt.sku ?? '',
          qty: 1,
          unitPrice: opt.price,
          unitCost: opt.cost ?? 0,
        },
      ];
    });
  };

  const calc = useMemo(() => {
    const subtotal = draftItems.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0);
    const shipping = Math.max(0, Number(draftShipping) || 0);
    const discount = Math.max(0, Number(draftDiscount) || 0);
    const total = Math.max(0, subtotal - discount + shipping);
    return { subtotal, shipping, discount, total };
  }, [draftItems, draftShipping, draftDiscount]);

  return (
    <div className="space-y-5">
      {err && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700">
          {err}
        </p>
      )}

      {p.paymentStatus === 'PENDING_VERIFICATION' && p.perms.verify && !closed && (
        <div className="rounded-2xl bg-sun-100 p-4">
          <p className="mb-3 text-sm font-semibold text-amber-900">Payment needs verification</p>
          <div className="flex gap-2">
            <button disabled={pending} onClick={() => run(() => verifyPayment(p.id, true))} className="btn btn-sm bg-sage-600 text-white hover:bg-sage-700">
              <Check size={15} /> Payment received
            </button>
            <button disabled={pending} onClick={() => run(() => verifyPayment(p.id, false))} className="btn btn-outline btn-sm">
              <X size={15} /> Not received
            </button>
          </div>
        </div>
      )}

      {p.perms.verify && (
        <div className="rounded-2xl border border-ink-200 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-semibold">Payment</p>
            <span className="text-xs text-ink-500">
              Now: <b className="text-ink-800">{PAY_LABEL[p.paymentStatus] ?? p.paymentStatus}</b>
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {p.paymentStatus !== 'PAID' && (
              <button disabled={pending} onClick={() => run(() => changePaymentStatus(p.id, 'PAID'))} className="btn btn-sm bg-sage-600 text-white hover:bg-sage-700">
                <Check size={15} /> Mark as Paid
              </button>
            )}
            <select
              aria-label="Change payment status"
              value={p.paymentStatus}
              disabled={pending}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'REFUNDED' && !confirm('Mark this order as refunded?')) return;
                run(() => changePaymentStatus(p.id, v));
              }}
              className="input w-auto py-1.5 text-[13px]"
            >
              {Object.entries(PAY_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <p className="help mt-2">Wrong click? You can change the payment status back at any time — every change is saved in the timeline.</p>
        </div>
      )}

      {p.perms.edit && !closed && (
        <div className="flex flex-wrap items-center gap-2">
          {next && (
            <button disabled={pending} onClick={() => run(() => updateOrderStatus(p.id, next))} className="btn btn-primary btn-sm">
              {pending && <Loader2 size={14} className="animate-spin" />} Mark as {label(next)}
            </button>
          )}
          <select
            aria-label="Change status"
            value={p.status}
            disabled={pending}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'CANCELLED') {
                setCancelOpen(true);
                return;
              }
              run(() => updateOrderStatus(p.id, val));
            }}
            className="input w-auto py-1.5 text-[13px]"
          >
            {['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', ...(p.perms.cancel ? ['CANCELLED', 'RETURNED'] : [])].map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => setEdit(true)} className="btn btn-outline btn-sm">
            Edit details
          </button>
          <button type="button" onClick={openItemsModal} className="btn btn-outline btn-sm">
            Edit items
          </button>
        </div>
      )}

      {p.perms.courier && !closed && (
        <div className="rounded-2xl border border-ink-200 p-4">
          <p className="mb-2 text-sm font-semibold">Courier</p>
          {p.consignmentId ? (
            <div className="space-y-2 text-sm">
              <p>
                <span className="font-semibold">{label(p.courier)}</span> · <span className="tnum">{p.consignmentId}</span>
              </p>
              <p className="text-ink-500">Last status: {p.courierStatus || '—'}</p>
              <div className="flex gap-2">
                <button disabled={pending} onClick={() => run(() => syncCourier(p.id))} className="btn btn-outline btn-sm">
                  <RefreshCw size={14} /> Sync status
                </button>
                <button
                  disabled={pending}
                  onClick={() =>
                    confirm('Unlink this booking from the order? (Cancel the parcel in the courier portal separately.)') &&
                    run(() => clearCourierBooking(p.id))
                  }
                  className="btn btn-ghost btn-sm"
                >
                  Unlink
                </button>
              </div>
            </div>
          ) : p.couriers.length ? (
            <div className="flex gap-2">
              <select value={prov} onChange={(e) => setProv(e.target.value)} className="input w-auto py-1.5 text-[13px]">
                {p.couriers.map((c) => (
                  <option key={c} value={c}>
                    {label(c)}
                  </option>
                ))}
              </select>
              <button disabled={pending || !prov} onClick={() => run(() => bookCourier(p.id, prov))} className="btn btn-dark btn-sm">
                {pending && <Loader2 size={14} className="animate-spin" />} Book parcel
              </button>
            </div>
          ) : (
            <p className="text-sm text-ink-500">No courier enabled. Enable one in Settings → Couriers.</p>
          )}
        </div>
      )}

      {p.perms.edit && (
        <form onSubmit={(e) => { e.preventDefault(); run(() => addNote(p.id, note), () => setNote('')); }} className="flex gap-2">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note (e.g. customer confirmed by phone)" className="input py-2 text-[13px]" />
          <button disabled={pending || !note.trim()} className="btn btn-outline btn-sm">
            Add
          </button>
        </form>
      )}

      {(p.perms.cancel || p.perms.delete) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-ink-200 pt-4">
          {p.perms.cancel && !closed && (
            <button type="button" disabled={pending} onClick={() => setCancelOpen(true)} className="btn btn-outline btn-sm text-amber-800">
              Cancel order
            </button>
          )}
          {p.perms.delete && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!confirm(`Delete order ${p.number || p.id} permanently? Stock will be restored if not cancelled.`)) return;
                run(() => deleteOrder(p.id));
              }}
              className="btn btn-sm bg-red-600 text-white hover:bg-red-700"
            >
              <Trash2 size={14} /> Delete order
            </button>
          )}
        </div>
      )}

      <Modal
        open={edit}
        onClose={() => setEdit(false)}
        title="Edit delivery details"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setEdit(false)}>
              Cancel
            </button>
            <button
              disabled={pending}
              className="btn btn-primary"
              onClick={() =>
                run(
                  () =>
                    updateOrderDetails(p.id, {
                      customerName: d.name,
                      phone: d.phone,
                      address: d.address,
                      area: d.area,
                      district: d.district,
                      notes: d.notes,
                    }),
                  () => setEdit(false)
                )
              }
            >
              Save
            </button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Name</label>
            <input className="input" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </div>
          <div>
            <label className="label">Phone</label>
            <input className="input tnum" value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} />
          </div>
          <div>
            <label className="label">District</label>
            <select className="input" value={d.district} onChange={(e) => setD({ ...d, district: e.target.value })}>
              <option value="">—</option>
              {DISTRICTS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Area / Thana</label>
            <input className="input" value={d.area} onChange={(e) => setD({ ...d, area: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Address</label>
            <textarea rows={2} className="input" value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} />
          </div>
          <div className="col-span-2">
            <label className="label">Customer note</label>
            <input className="input" value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} />
          </div>
        </div>
      </Modal>

      <Modal
        open={editItemsOpen}
        onClose={() => setEditItemsOpen(false)}
        title={`Edit items · ${p.number || p.id}`}
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setEditItemsOpen(false)}>
              Cancel
            </button>
            <button
              disabled={pending || draftItems.length === 0}
              className="btn btn-primary"
              onClick={() =>
                run(
                  () =>
                    updateOrderItems(p.id, {
                      items: draftItems,
                      shippingFee: calc.shipping,
                      discount: calc.discount,
                    }),
                  () => setEditItemsOpen(false)
                )
              }
            >
              {pending && <Loader2 size={14} className="animate-spin" />} Save &amp; recalculate
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {catalog.length > 0 && (
            <div className="space-y-2 rounded-xl border border-ink-200 p-3">
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={catalogQuery}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCatalogQuery(val);
                    const first = catalog.find(
                      (v) => v.label.toLowerCase().includes(val.trim().toLowerCase()) || (v.sku ?? '').toLowerCase().includes(val.trim().toLowerCase())
                    );
                    if (first) setSelectedVariantId(first.variantId);
                  }}
                  placeholder="Search store products / SKU..."
                  className="input pl-8 text-[13px]"
                />
              </div>
              <div className="flex gap-2">
                <select
                  value={selectedVariantId}
                  onChange={(e) => setSelectedVariantId(e.target.value)}
                  className="input text-[13px]"
                  disabled={filteredCatalog.length === 0}
                >
                  {filteredCatalog.length === 0 ? (
                    <option value="">No store products found</option>
                  ) : (
                    filteredCatalog.map((v) => (
                      <option key={v.variantId} value={v.variantId}>
                        {v.label} — ৳{v.price} {typeof v.stock === 'number' ? `(stock: ${v.stock})` : ''}
                      </option>
                    ))
                  )}
                </select>
                <button type="button" onClick={addCatalogItem} disabled={!selectedVariantId} className="btn btn-dark btn-sm shrink-0">
                  <Plus size={14} /> Add
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            {draftItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-ink-200 p-4 text-center text-sm text-ink-500">
                No items in order. Select a product from your store catalog above.
              </p>
            ) : (
              draftItems.map((it, idx) => (
                <div key={`${it.variantId || it.name}-${idx}`} className="grid grid-cols-12 items-center gap-2 rounded-xl border border-ink-200 p-2 text-[13px]">
                  <div className="col-span-5">
                    <div className="font-medium leading-tight">{it.name}</div>
                    {it.variantName && <div className="text-[11px] text-ink-500">{it.variantName}</div>}
                    <div className="text-[11px] text-ink-500 tnum">
                      Row: ৳{(Number(it.qty) || 0) * (Number(it.unitPrice) || 0)}
                    </div>
                  </div>
                  <div className="col-span-3 flex items-center justify-center gap-1">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={it.qty <= 1}
                      onClick={() => changeQty(idx, it.qty - 1)}
                      className="btn btn-ghost btn-sm px-1.5"
                    >
                      <Minus size={13} />
                    </button>
                    <input
                      type="number"
                      min={1}
                      className="input w-12 py-1 text-center tnum"
                      value={it.qty}
                      onChange={(e) => changeQty(idx, Number(e.target.value))}
                    />
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => changeQty(idx, it.qty + 1)}
                      className="btn btn-ghost btn-sm px-1.5"
                    >
                      <Plus size={13} />
                    </button>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      min={0}
                      className="input py-1 text-right tnum"
                      value={it.unitPrice}
                      onChange={(e) => changeUnitPrice(idx, Number(e.target.value))}
                    />
                  </div>
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeItem(idx)}
                      className="btn btn-ghost btn-sm px-1.5 text-red-600"
                      aria-label="Remove item"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-ink-200 pt-3 text-[13px]">
            <div>
              <label className="label">Shipping fee</label>
              <input
                type="number"
                min={0}
                className="input tnum"
                value={draftShipping}
                onChange={(e) => setDraftShipping(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div>
              <label className="label">Discount</label>
              <input
                type="number"
                min={0}
                className="input tnum"
                value={draftDiscount}
                onChange={(e) => setDraftDiscount(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
          </div>

          <div className="rounded-xl bg-ink-50 p-3 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span className="font-semibold tnum">৳{calc.subtotal}</span>
            </div>
            <div className="mt-1 flex justify-between text-ink-600">
              <span>Shipping / Discount</span>
              <span className="tnum">
                +৳{calc.shipping} / -৳{calc.discount}
              </span>
            </div>
            <div className="mt-1 flex justify-between text-base font-bold">
              <span>New Total</span>
              <span className="tnum">৳{calc.total}</span>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="Cancel order"
        footer={
          <>
            <button className="btn btn-outline" onClick={() => setCancelOpen(false)}>
              Keep order
            </button>
            <button
              disabled={pending}
              className="btn btn-sm bg-red-600 text-white hover:bg-red-700"
              onClick={() => run(() => cancelOrderWithReason(p.id, cancelReason), () => { setCancelOpen(false); setCancelReason(''); })}
            >
              Confirm cancel
            </button>
          </>
        }
      >
        <div className="space-y-2">
          <label className="label">Reason (optional)</label>
          <input className="input" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} placeholder="e.g. Customer changed mind / duplicate order" />
        </div>
      </Modal>
    </div>
  );
}
