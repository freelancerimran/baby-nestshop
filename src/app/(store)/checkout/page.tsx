import { getPublicPayments, getSetting } from '@/lib/settings';
import { DISTRICTS } from '@/lib/bd';
import { db } from '@/lib/db';
import { CheckoutForm } from '@/components/store/CheckoutForm';
import { LandingCheckout } from '@/components/landing/LandingCheckout';
import { tiersWithItems } from '@/lib/landing/queries';

export const metadata = { title: 'Checkout', robots: { index: false } };

type Props = { searchParams: { lp?: string; tier?: string; at?: string } };

/** Landing bundle handoff (?lp=&tier=&at=): price/qty/free-shipping/items come from the DB tier and are re-validated by createOrder. */
async function loadLandingTier(lp?: string, tier?: string) {
  if (!lp || !tier || lp.length > 40 || tier.length > 40) return null;
  const t = await db.landingPageBundleTier.findFirst({
    where: { id: tier, landingPageId: lp, active: true, landingPage: { published: true } },
    include: { landingPage: { select: { id: true, slug: true, title: true, accentColor: true, productId: true, variantId: true } } },
  });
  if (!t) return null;
  const [dto] = await tiersWithItems([t], t.landingPage);
  if (!dto?.items.length || dto.items.some((i) => !i.available)) return null;
  return {
    landingPageId: t.landingPage.id,
    slug: t.landingPage.slug,
    accent: /^#[0-9a-fA-F]{3,8}$/.test(t.landingPage.accentColor) ? t.landingPage.accentColor : '#0F3D5E',
    title: dto.isCombo ? dto.label : dto.items[0].name,
    image: dto.thumbnailUrl || dto.items[0].image,
    tier: dto,
  };
}

export default async function CheckoutPage({ searchParams }: Props) {
  const [payments, store, landing] = await Promise.all([getPublicPayments(), getSetting('store'), loadLandingTier(searchParams.lp, searchParams.tier)]);
  const shipping = { inside: store.shippingInsideDhaka, outside: store.shippingOutsideDhaka, freeOver: store.freeShippingOver };
  return (
    <div className="container-x py-8 sm:py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl leading-tight sm:text-5xl">Checkout</h1>
        <p className="text-sm text-ink-500">{landing ? 'Offer' : 'Cart'} — <span className="text-ink-900">Details &amp; payment</span> — Confirmation</p>
      </div>
      {landing ? (
        <LandingCheckout data={landing} attributionToken={(searchParams.at || '').slice(0, 64)} payments={payments} districts={DISTRICTS} shipping={shipping} />
      ) : (
        <CheckoutForm payments={payments} districts={DISTRICTS} shipping={shipping} />
      )}
    </div>
  );
}
