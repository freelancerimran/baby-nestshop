import { getPublicPayments, getSetting } from '@/lib/settings';
import { DISTRICTS } from '@/lib/bd';
import { CheckoutForm } from '@/components/store/CheckoutForm';

export const metadata = { title: 'Checkout' };

export default async function CheckoutPage() {
  const [payments, store] = await Promise.all([getPublicPayments(), getSetting('store')]);
  return (
    <div className="container-x py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl leading-tight sm:text-5xl">Checkout</h1>
        <p className="text-sm text-ink-500">Cart — <span className="text-ink-900">Details &amp; payment</span> — Confirmation</p>
      </div>
      <CheckoutForm
        payments={payments}
        districts={DISTRICTS}
        shipping={{ inside: store.shippingInsideDhaka, outside: store.shippingOutsideDhaka, freeOver: store.freeShippingOver }}
      />
    </div>
  );
}
