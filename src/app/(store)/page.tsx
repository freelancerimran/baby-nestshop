import Link from 'next/link';
import { Star, ArrowRight } from 'lucide-react';
import { db } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { activeWhere, productInclude, toCard, topSellingIds, productsByIds } from '@/lib/catalog';
import { HeroSlider } from '@/components/store/HeroSlider';
import { PremiumTabs } from '@/components/store/PremiumTabs';
import { ArtByIndex, HeroScene, BookArt } from '@/components/store/Art';

const TINTS = ['#F4DFD9', '#DCEBE5', '#F6E7C4', '#E7E1F3'];
const AGE_TINTS = ['#F4DFD9', '#F6E7C4', '#DCEBE5', '#E7E1F3'];

export default async function HomePage() {
  const home = await getSetting('home');
  const S = home.sections;
  const H = home.hero;
  const [slides, cats, banners] = await Promise.all([
    H.enabled ? [] : db.heroSlide.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
    S.categories ? db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], take: 3, include: { _count: { select: { products: { where: activeWhere } } } } }) : [],
    S.promos ? db.banner.findMany({ where: { active: true, slot: 'PROMO' }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], take: 3 }) : [],
  ]);

  let tabs: { key: string; label: string; items: ReturnType<typeof toCard>[] }[] = [];
  if (S.tabs) {
    const [bestIds, mostIds, newest] = await Promise.all([
      topSellingIds(7, 10), topSellingIds(null, 10),
      db.product.findMany({ where: activeWhere, include: productInclude, orderBy: { createdAt: 'desc' }, take: 20 }),
    ]);
    const [best, most] = await Promise.all([productsByIds(bestIds), productsByIds(mostIds)]);
    const featured = newest.filter((p) => p.featured);
    const foryou = [...featured, ...newest.filter((p) => !p.featured)].slice(0, 10);
    tabs = [
      { key: 'best', label: home.tabLabels.best, items: (best.length ? best : foryou).map(toCard) },
      { key: 'most', label: home.tabLabels.most, items: (most.length ? most : newest.slice(0, 10)).map(toCard) },
      { key: 'foryou', label: home.tabLabels.foryou, items: foryou.map(toCard) },
    ];
  }

  return (
    <div className="home-x bg-[#F6F2EB] pb-4 text-[#1B2B2A]">
      {/* HERO */}
      {H.enabled ? (
        <section className="container-x pt-6 sm:pt-7">
          <div className="flex flex-wrap items-stretch overflow-hidden rounded-[32px] bg-[#DDE8DF] sm:rounded-[48px] lg:min-h-[640px]">
            <div className="flex min-w-0 flex-1 basis-[340px] flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 lg:py-16">
              {H.eyebrow && <div className="text-xs tracking-[0.2em] text-brand-800">{H.eyebrow}</div>}
              <h1 className="mt-5 text-[34px] leading-[1.35] sm:text-5xl lg:text-[64px] lg:leading-[1.3]">{H.headline}</h1>
              {H.subtext && <p className="mt-5 max-w-md text-base leading-8 text-[#42554F] sm:text-lg">{H.subtext}</p>}
              <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
                {H.ctaLabel && <Link href={H.ctaHref || '/shop'} className="rounded-full bg-brand-800 px-9 py-4 text-[15px] text-white transition hover:bg-brand-900">{H.ctaLabel}</Link>}
                {H.link2Label && <Link href={H.link2Href || '#best'} className="border-b border-ink-900 pb-0.5 text-[15px]">{H.link2Label}</Link>}
              </div>
            </div>
            <div className="relative min-h-[380px] min-w-0 flex-1 basis-[320px]">
              <div className="absolute bottom-0 left-1/2 top-8 w-[min(440px,86%)] -translate-x-1/2 overflow-hidden rounded-t-[220px]">
                {H.imageUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={H.imageUrl} alt="" className="h-full w-full object-cover" /> : <HeroScene />}
              </div>
            </div>
          </div>
        </section>
      ) : (
        slides.length > 0 && (
          <div className="container-x pt-5">
            <HeroSlider slides={slides.map((s) => ({ id: s.id, title: s.title, subtitle: s.subtitle, ctaLabel: s.ctaLabel, ctaHref: s.ctaHref, imageUrl: s.imageUrl, bgColor: s.bgColor }))} />
          </div>
        )
      )}

      {/* TRUST STRIP */}
      {S.features && home.features.length > 0 && (
        <section className="container-x py-10 sm:py-12">
          <div className="grid grid-cols-2 gap-y-6 lg:grid-cols-4">
            {home.features.slice(0, 4).map((f, i) => (
              <div key={i} className="border-l border-[#DCD4C4] px-5 sm:px-7">
                <div className="text-lg text-brand-800">{f.title}</div>
                <div className="mt-1 text-[13px] leading-6 text-[#5B6C66]">{f.text}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CATEGORIES (bento) */}
      {S.categories && cats.length > 0 && (
        <section className="container-x pt-8 sm:pt-12">
          <div className="mb-8 flex items-end justify-between gap-4">
            <h2 className="text-3xl leading-tight sm:text-5xl">{home.categoriesTitle}</h2>
            <Link href="/shop" className="border-b border-ink-900 pb-0.5 text-sm">{home.categoriesLinkLabel}</Link>
          </div>
          <div className="grid gap-4 sm:gap-5 lg:h-[640px] lg:grid-cols-[1.25fr_1fr_1fr] lg:grid-rows-2">
            {cats.map((c, i) => (
              <Link key={c.id} href={`/shop?category=${c.slug}`} style={{ background: TINTS[i % TINTS.length] }}
                className={`group relative flex min-h-[260px] flex-col justify-between overflow-hidden rounded-[28px] p-7 transition hover:-translate-y-1 sm:rounded-[36px] sm:p-9 ${i === 0 ? 'lg:row-span-2' : ''}`}>
                <div className="relative z-10">
                  <div className="text-xs tracking-[0.15em] text-ink-600 tnum">{c._count.products} {home.itemsLabel}</div>
                  <div className={`mt-2 ${i === 0 ? 'text-4xl' : 'text-3xl'}`}>{c.name}</div>
                </div>
                <div className="flex flex-1 items-end justify-center">
                  {c.imageUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={c.imageUrl} alt="" className="max-h-[75%] w-auto max-w-full rounded-2xl object-contain transition duration-500 group-hover:scale-105" /> : <ArtByIndex i={i} className={i === 0 ? 'w-[55%]' : 'w-[48%]'} />}
                </div>
              </Link>
            ))}
            <Link href={home.giftTile.href || '/shop'} className={`flex items-center justify-between gap-6 rounded-[28px] bg-brand-800 p-7 text-white transition hover:-translate-y-1 sm:rounded-[36px] sm:px-10 lg:col-span-2`}>
              <div>
                <div className="text-xs tracking-[0.15em] text-brand-200">{home.giftTile.eyebrow}</div>
                <div className="mt-2 text-2xl leading-snug sm:text-4xl">{home.giftTile.title}</div>
              </div>
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F6F2EB] text-brand-800"><ArrowRight size={22} /></span>
            </Link>
          </div>
        </section>
      )}

      {/* PRODUCT TABS */}
      {S.tabs && <PremiumTabs title={home.tabsTitle} tabs={tabs} />}

      {/* STORY */}
      {S.story && (
        <section className="container-x pt-24 sm:pt-28">
          <div className="flex flex-wrap items-center gap-12 lg:gap-20">
            <div className="flex min-h-[340px] min-w-0 flex-1 basis-[320px] items-end justify-center overflow-hidden rounded-t-[200px] rounded-b-[36px] bg-[#DCEBE5] pb-10 lg:min-h-[560px]">
              {home.story.imageUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={home.story.imageUrl} alt="" className="h-full w-full object-cover" /> : <BookArt className="w-[44%]" />}
            </div>
            <div className="min-w-0 flex-1 basis-[320px]">
              <div className="text-xs tracking-[0.2em] text-brand-600">{home.story.eyebrow}</div>
              <h2 className="mt-4 text-3xl leading-[1.4] sm:text-5xl">{home.story.title}</h2>
              <div className="mt-8">
                {home.storyPoints.map((x, i) => (
                  <div key={i} className="flex gap-6 border-t border-[#DCD4C4] py-5">
                    <span className="w-8 shrink-0 text-xl text-brand-600 tnum">{String(i + 1).padStart(2, '0')}</span>
                    <div><div className="text-lg">{x.title}</div><div className="mt-1 text-[15px] leading-7 text-[#5B6C66]">{x.text}</div></div>
                  </div>
                ))}
              </div>
              {home.story.ctaLabel && <Link href={home.story.ctaHref || '/shop'} className="mt-6 inline-block rounded-full bg-brand-800 px-8 py-4 text-[15px] text-white transition hover:bg-brand-900">{home.story.ctaLabel}</Link>}
            </div>
          </div>
        </section>
      )}

      {/* AGES */}
      {S.ages && home.ageItems.length > 0 && (
        <section className="container-x pt-24 sm:pt-28">
          <h2 className="mb-8 text-3xl sm:text-5xl">{home.agesTitle}</h2>
          <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
            {home.ageItems.map((a, i) => (
              <Link key={i} href={a.href || '/shop'} style={{ background: AGE_TINTS[i % AGE_TINTS.length] }} className="flex h-[180px] flex-col justify-between rounded-[28px] p-6 transition hover:-translate-y-1 sm:h-[230px] sm:rounded-[32px] sm:p-8">
                <span className="text-4xl text-brand-800 sm:text-6xl">{a.n}</span>
                <span className="flex items-center justify-between text-sm sm:text-[15px]">{a.label}<ArrowRight size={16} /></span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* PROMO BANNERS (optional, from admin) */}
      {S.promos && banners.length > 0 && (
        <section className="container-x pt-24">
          <div className="grid gap-4 md:grid-cols-3">
            {banners.map((b) => {
              const body = (
                <div className="relative flex min-h-[180px] overflow-hidden rounded-[28px] p-7" style={{ background: b.bgColor || '#DCEBE5' }}>
                  <div className="relative z-10 max-w-[62%]">
                    <h3 className="text-xl leading-snug">{b.title}</h3>
                    {b.subtitle && <p className="mt-2 text-sm text-ink-700">{b.subtitle}</p>}
                    {b.ctaLabel && <span className="mt-4 inline-block border-b border-ink-900 text-sm">{b.ctaLabel}</span>}
                  </div>
                  {b.imageUrl ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={b.imageUrl} alt="" className="absolute bottom-0 right-0 h-full w-[45%] object-cover" /> : <div className="absolute -bottom-8 -right-8 h-36 w-36 rounded-full bg-white/50" />}
                </div>
              );
              return b.href ? <Link key={b.id} href={b.href} className="block transition hover:-translate-y-1">{body}</Link> : <div key={b.id}>{body}</div>;
            })}
          </div>
        </section>
      )}

      {/* REVIEWS */}
      {S.reviews && home.reviews.length > 0 && (
        <section className="container-x pt-24 sm:pt-28">
          <div className="flex flex-wrap gap-10 lg:gap-14">
            <div className="min-w-0 flex-[1.3_1_320px]">
              <div className="flex gap-1 text-sun-500">{Array.from({ length: 5 }).map((_, k) => <Star key={k} size={20} fill={k < home.reviews[0].rating ? 'currentColor' : 'none'} />)}</div>
              <p className="mt-6 text-2xl leading-[1.7] sm:text-4xl sm:leading-[1.6]">“{home.reviews[0].text}”</p>
              <div className="mt-6 text-[15px]">{home.reviews[0].name}</div>
            </div>
            <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-5">
              {home.reviews.slice(1, 3).map((r, i) => (
                <figure key={i} className="rounded-[28px] bg-white p-7">
                  <div className="flex gap-0.5 text-sun-500">{Array.from({ length: 5 }).map((_, k) => <Star key={k} size={14} fill={k < r.rating ? 'currentColor' : 'none'} />)}</div>
                  <blockquote className="mt-3 text-[15px] leading-8 text-[#3B4D47]">{r.text}</blockquote>
                  <figcaption className="mt-3 text-sm">{r.name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* WIDE BANNER */}
      {S.app && home.app.title && (
        <section className="container-x pt-24 sm:pt-28">
          <div className="relative overflow-hidden rounded-[32px] bg-[#F1D9A0] p-8 sm:rounded-[48px] sm:p-16">
            <div className="relative z-10 max-w-xl">
              <h2 className="text-3xl leading-snug sm:text-4xl">{home.app.title}</h2>
              <p className="mt-3 leading-8 text-[#5B4A1E]">{home.app.subtitle}</p>
              {home.app.ctaLabel && home.app.ctaHref && <Link href={home.app.ctaHref} className="mt-7 inline-block rounded-full bg-brand-800 px-8 py-4 text-[15px] text-white transition hover:bg-brand-900">{home.app.ctaLabel}</Link>}
            </div>
            {home.app.imageUrl && /* eslint-disable-next-line @next/next/no-img-element */ <img src={home.app.imageUrl} alt="" className="absolute inset-y-0 right-0 hidden h-full w-2/5 object-cover md:block" />}
          </div>
        </section>
      )}
    </div>
  );
}
