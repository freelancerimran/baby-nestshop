'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Minus, Plus, ShieldCheck, ShoppingBag, Truck, RefreshCw, X, ZoomIn } from 'lucide-react';
import { useCart } from './cart';
import { TrackOnMount, useTrack } from './tracking';
import { cn, discountPct, money } from '@/lib/utils';

export type PV = {
  id: string; slug: string; name: string; images: string[]; sku: string;
  brand: { name: string; slug: string; logoUrl: string } | null;
  category: { name: string; slug: string } | null;
  descriptionHtml: string;
  delivery: { inside: number; outside: number; freeOver: number; phone: string };
  offers?: { code: string; text: string; detail: string }[];
  variants: { id: string; name: string; sku: string; price: number; comparePrice: number | null; stock: number; images: string[] }[];
};

export function ProductView({ p }: { p: PV }) {
  const router = useRouter();
  const cart = useCart();
  const { track } = useTrack();
  const first = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  const [vid, setVid] = useState(first?.id);
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const [tab, setTab] = useState<'desc' | 'spec' | 'ship'>('desc');
  const [stickyOn, setStickyOn] = useState(false);
  const cta = useRef<HTMLDivElement>(null);
  const v = p.variants.find((x) => x.id === vid) ?? first;
  const multi = p.variants.length > 1;

  const gallery = useMemo(() => {
    const vi = v?.images ?? [];
    const all = [...vi, ...p.images.filter((i) => !vi.includes(i))];
    return all.length ? all : ['/placeholder.svg'];
  }, [p.images, v]);

  // show the sticky mobile buy bar once the main buttons scroll out of view
  useEffect(() => {
    const el = cta.current; if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setStickyOn(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el); return () => io.disconnect();
  }, []);
  // lightbox keyboard
  useEffect(() => {
    if (!lightbox) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false);
      if (e.key === 'ArrowRight') setImg((i) => (i + 1) % gallery.length);
      if (e.key === 'ArrowLeft') setImg((i) => (i - 1 + gallery.length) % gallery.length);
    };
    window.addEventListener('keydown', k);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = prev; };
  }, [lightbox, gallery.length]);

  if (!v) return null;
  const off = discountPct(v.price, v.comparePrice);
  const out = v.stock <= 0;
  const low = !out && v.stock <= 5;
  const line = { variantId: v.id, productId: p.id, slug: p.slug, name: p.name, variant: v.name === 'Default' ? '' : v.name, price: v.price, comparePrice: v.comparePrice, image: gallery[0] === '/placeholder.svg' ? '' : gallery[0], stock: v.stock, brand: p.brand?.name };
  const data = { content_ids: [p.id], content_name: p.name, content_type: 'product', contents: [{ id: p.id, quantity: qty, item_price: v.price }], value: v.price * qty, currency: 'BDT' };

  const addToCart = () => { cart.add(line, qty); track('AddToCart', data); };
  const buyNow = () => { cart.add(line, qty, { open: false }); track('AddToCart', data); router.push('/checkout'); };
  const move = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  const specs: [string, string][] = [
    ['Brand', p.brand?.name || 'BabyNest'], ['Category', p.category?.name || '—'],
    ...(v.sku || p.sku ? [['SKU', v.sku || p.sku] as [string, string]] : []),
    ...(multi ? [['Options', p.variants.map((x) => x.name).join(', ')] as [string, string]] : []),
    ['Availability', out ? 'Out of stock' : low ? `Only ${v.stock} left` : 'In stock'],
  ];

  return (
    <>
      <div className="grid gap-8 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <TrackOnMount event="ViewContent" data={{ content_ids: [p.id], content_name: p.name, content_type: 'product', contents: [{ id: p.id, quantity: 1, item_price: first?.price ?? 0 }], value: first?.price ?? 0, currency: 'BDT' }} once={`vc_${p.id}`} />

        {/* Gallery */}
        <div className="flex flex-col gap-3 lg:sticky lg:top-32 lg:h-fit lg:flex-row-reverse lg:gap-4">
          <div className="group relative flex-1 cursor-zoom-in overflow-hidden rounded-[28px] bg-[#DCEBE5] sm:rounded-[36px]"
            onMouseMove={move} onMouseLeave={() => setZoom(null)} onClick={() => setLightbox(true)}>
            <div className="aspect-[1/1.08] w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={gallery[img] || gallery[0]} alt={p.name} className="h-full w-full object-cover transition-transform duration-200"
                style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined} />
            </div>
            {off > 0 && <span className="absolute left-5 top-5 rounded-2xl bg-white px-3.5 py-1.5 text-xs text-brand-800 tnum">-{off}%</span>}
            <span className="absolute bottom-4 right-4 hidden items-center gap-1 rounded-full bg-white/90 px-3 py-1.5 text-xs text-ink-700 shadow-sm group-hover:flex"><ZoomIn size={14} /> Zoom</span>
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1 lg:max-h-[560px] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pb-0 lg:pr-1">
              {gallery.map((g, i) => (
                <button key={g + i} onClick={() => setImg(i)} onMouseEnter={() => setImg(i)} aria-label={`Show image ${i + 1}`}
                  className={cn('h-[76px] w-[76px] shrink-0 overflow-hidden rounded-[20px] border-2 bg-[#F4DFD9] transition lg:h-[88px] lg:w-[88px]', i === img ? 'border-brand-800' : 'border-transparent opacity-80 hover:opacity-100')}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={g} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Info */}
        <div className="space-y-6">
          <nav className="text-[13px] text-ink-500" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-brand-700">Home</Link> &nbsp;/&nbsp; <Link href="/shop" className="hover:text-brand-700">Shop</Link>
            {p.category && <> &nbsp;/&nbsp; <Link href={`/shop?category=${p.category.slug}`} className="hover:text-brand-700">{p.category.name}</Link></>}
          </nav>
          <div>
            <Link href={p.brand ? `/brand/${p.brand.slug}` : '/shop'} className="inline-flex items-center gap-2 text-xs tracking-[0.2em] text-brand-600 hover:text-brand-800">
              {p.brand?.logoUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.brand.logoUrl} alt="" className="h-5 w-5 rounded-full object-contain" />}
              {p.brand?.name || 'BabyNest'}
            </Link>
            <h1 className="mt-3 text-3xl leading-[1.35] sm:text-5xl sm:leading-[1.3]">{p.name}</h1>
          </div>

          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 tnum">
            <span className="text-4xl text-brand-800">{money(v.price)}</span>
            {v.comparePrice && v.comparePrice > v.price && (
              <>
                <span className="text-lg text-ink-400 line-through">{money(v.comparePrice)}</span>
                <span className="rounded-2xl bg-[#DDE8DF] px-3 py-1 text-xs text-brand-800">Save {money(v.comparePrice - v.price)}</span>
              </>
            )}
            <span className={cn('ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs', out ? 'bg-red-50 text-red-700' : low ? 'bg-amber-50 text-amber-800' : 'bg-[#DDE8DF] text-brand-800')}>
              <span className={cn('h-2 w-2 rounded-full', out ? 'bg-red-500' : low ? 'bg-amber-500' : 'bg-brand-600')} />
              {out ? 'Out of stock' : low ? `Only ${v.stock} left` : 'In stock'}
            </span>
          </div>
          {!!p.offers?.length && (
            <div className="space-y-2">
              {p.offers.map((o) => (
                <button key={o.code} type="button" onClick={() => { try { navigator.clipboard?.writeText(o.code); } catch { /* ignore */ } }} title="Tap to copy the code"
                  className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-brand-300 bg-white/60 px-4 py-3 text-left">
                  <span className="text-sm text-ink-700"><span className="text-ink-900">{o.text}</span>{o.detail !== o.text && <span className="text-ink-500"> · {o.detail}</span>}</span>
                  <span className="ml-auto rounded-lg bg-white px-2.5 py-1 text-xs tracking-wider text-brand-700 tnum shadow-card">{o.code}</span>
                </button>
              ))}
            </div>
          )}

          {multi && (
            <div>
              <div className="mb-3 text-[13px] tracking-wide text-ink-600">Option: <span className="text-ink-900">{v.name}</span></div>
              <div className="flex flex-wrap gap-2.5">
                {p.variants.map((x) => (
                  <button key={x.id} disabled={x.stock <= 0} onClick={() => { setVid(x.id); setQty(1); setImg(0); }}
                    className={cn('min-h-[46px] rounded-full border px-6 text-sm transition', x.id === v.id ? 'border-brand-800 bg-brand-800 text-white' : 'border-[#D9D1C1] bg-transparent text-ink-900 hover:border-ink-900', x.stock <= 0 && 'cursor-not-allowed line-through opacity-50')}>{x.name}</button>
                ))}
              </div>
            </div>
          )}

          <div ref={cta} className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center rounded-full border border-[#D9D1C1] bg-white/60">
                <button aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))} className="p-4 hover:text-brand-700"><Minus size={16} /></button>
                <span className="w-8 text-center tnum">{qty}</span>
                <button aria-label="Increase quantity" onClick={() => setQty(Math.min(v.stock || 1, qty + 1))} disabled={qty >= v.stock} className="p-4 hover:text-brand-700 disabled:opacity-40"><Plus size={16} /></button>
              </div>
              <span className="ml-auto text-sm text-ink-500">Total <span className="text-lg text-ink-900 tnum">{money(v.price * qty)}</span></span>
            </div>
            <button disabled={out} onClick={addToCart} className="flex w-full items-center justify-center gap-2 rounded-full bg-brand-800 py-[18px] text-base text-white transition hover:bg-brand-900 disabled:opacity-50"><ShoppingBag size={18} /> Add to Cart</button>
            <button disabled={out} onClick={buyNow} className="w-full rounded-full border border-ink-900 py-4 text-base transition hover:bg-ink-900 hover:text-white disabled:opacity-50">Buy Now</button>
          </div>

          <ul className="grid gap-3 border-y border-[#DCD4C4] py-5 text-sm sm:grid-cols-3">
            {[{ i: Truck, t: 'Fast delivery' }, { i: ShieldCheck, t: 'Baby-safe quality' }, { i: RefreshCw, t: 'Easy returns' }].map((x) => (
              <li key={x.t} className="flex items-center gap-2.5 text-ink-700"><x.i size={18} className="text-brand-600" />{x.t}</li>
            ))}
          </ul>
          {(v.sku || p.sku) && <p className="text-xs text-ink-500">SKU: <span className="tnum">{v.sku || p.sku}</span></p>}
        </div>
      </div>

      {/* Tabs */}
      <section className="mt-16">
        <div role="tablist" className="flex gap-8 overflow-x-auto border-b border-[#DCD4C4]">
          {([['desc', 'Description'], ['spec', 'Specifications'], ['ship', 'Delivery & Returns']] as const).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={cn('-mb-px min-h-[48px] whitespace-nowrap border-b-2 py-3 text-[15px] transition', tab === k ? 'border-ink-900 text-ink-900' : 'border-transparent text-ink-400 hover:text-ink-700')}>{l}</button>
          ))}
        </div>
        <div className="max-w-3xl animate-fadeIn py-8">
          {tab === 'desc' && (p.descriptionHtml ? <div className="prose-policy" dangerouslySetInnerHTML={{ __html: p.descriptionHtml }} /> : <p className="text-sm text-ink-500">No description yet.</p>)}
          {tab === 'spec' && (
            <dl className="border-t border-[#DCD4C4] text-sm">
              {specs.map(([k, val]) => <div key={k} className="grid grid-cols-[140px_1fr] gap-3 border-b border-[#DCD4C4] py-4"><dt className="text-ink-500">{k}</dt><dd className="tnum">{val}</dd></div>)}
            </dl>
          )}
          {tab === 'ship' && (
            <div className="prose-policy">
              <ul>
                <li>Delivery inside Dhaka: <span className="tnum">{money(p.delivery.inside)}</span> · outside Dhaka: <span className="tnum">{money(p.delivery.outside)}</span>.</li>
                {p.delivery.freeOver > 0 && <li>Free delivery on orders over <span className="tnum">{money(p.delivery.freeOver)}</span>.</li>}
                <li>Cash on Delivery and mobile payment options are available at checkout.</li>
                <li>Returns and exchanges are handled under our <Link href="/cancellation-refund-policy">Cancellation, Return &amp; Refund Policy</Link>.</li>
                {p.delivery.phone && <li>Need help? Call <span className="tnum">{p.delivery.phone}</span>.</li>}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Sticky mobile buy bar */}
      {stickyOn && (
        <div className="fixed inset-x-0 bottom-0 z-30 animate-riseIn border-t border-[#DCD4C4] bg-[#F6F2EB]/95 p-3 shadow-pop backdrop-blur lg:hidden">
          <div className="container-x flex items-center gap-3 !px-1">
            <div className="min-w-0 flex-1"><p className="truncate text-xs text-ink-500">{p.name}</p><p className="text-lg tnum">{money(v.price * qty)}</p></div>
            <button disabled={out} onClick={addToCart} aria-label="Add to Cart" className="rounded-full border border-ink-900 px-4 py-3"><ShoppingBag size={17} /></button>
            <button disabled={out} onClick={buyNow} className="rounded-full bg-brand-800 px-6 py-3 text-sm text-white">Buy Now</button>
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div className="fixed inset-0 z-[60] flex animate-fadeIn items-center justify-center bg-ink-900/90 p-4" role="dialog" aria-modal="true" aria-label="Product image" onClick={() => setLightbox(false)}>
          <button className="absolute right-4 top-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" aria-label="Close" onClick={() => setLightbox(false)}><X size={22} /></button>
          {gallery.length > 1 && <button className="absolute left-3 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" aria-label="Previous image" onClick={(e) => { e.stopPropagation(); setImg((i) => (i - 1 + gallery.length) % gallery.length); }}><ChevronLeft size={24} /></button>}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={gallery[img]} alt={p.name} className="max-h-[88vh] max-w-full rounded-2xl object-contain" onClick={(e) => e.stopPropagation()} />
          {gallery.length > 1 && <button className="absolute right-3 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" aria-label="Next image" onClick={(e) => { e.stopPropagation(); setImg((i) => (i + 1) % gallery.length); }}><ChevronRight size={24} /></button>}
        </div>
      )}
    </>
  );
}
