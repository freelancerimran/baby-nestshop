import { DEFAULT_SECTION_ORDER, defaultSectionConfig, type SectionConfigMap, type SectionType } from './sections';

/** Example payload used when a page is created: a complete, editable page that mirrors the reference layout. */
export function exampleSections(productName: string): { type: SectionType; config: SectionConfigMap[SectionType] }[] {
  const name = productName || 'Our product';
  const cfg: Partial<{ [K in SectionType]: SectionConfigMap[K] }> = {
    OFFER_BANNER: { ...defaultSectionConfig('OFFER_BANNER'), text: 'FREE DELIVERY · Offer ends in', countdown: true },
    HERO: {
      ...defaultSectionConfig('HERO'),
      ratingValue: 4.9,
      ratingCount: 1200,
      bullets: [
        { icon: '✅', text: 'Safe, baby-friendly materials' },
        { icon: '🚚', text: 'Cash on Delivery all over Bangladesh' },
        { icon: '🎁', text: 'Gift-ready packaging' },
        { icon: '↩️', text: '7-day easy exchange' },
      ],
      comboHeading: `Choose your ${name} pack`,
      trustNote: 'Pay when you receive it',
    },
    FAQ: {
      ...defaultSectionConfig('FAQ'),
      items: [
        { q: 'How long does delivery take?', a: 'Inside Dhaka 1–2 days, outside Dhaka 2–4 days.' },
        { q: 'Can I pay on delivery?', a: 'Yes. Cash on Delivery is available everywhere in Bangladesh.' },
        { q: 'What if I am not happy with it?', a: 'Contact us within 7 days and we will arrange an exchange.' },
      ],
    },
    FEATURES: {
      blocks: [
        { heading: `Why parents love ${name}`, body: 'Explain the main problem your customer has and how this product solves it. Keep it short and concrete.', imageUrl: '', imageSide: 'right', tone: 'light', beforeLabel: '', afterLabel: '' },
      ],
    },
    GALLERY: { ...defaultSectionConfig('GALLERY'), heading: `See ${name} in real life` },
    GUARANTEE: { ...defaultSectionConfig('GUARANTEE'), headline: `The ${name} promise`, body: 'Try it at home. If it does not fit your routine, contact us within 7 days for an exchange.', footnote: 'Fast delivery · Easy exchange' },
    REVIEWS: { ...defaultSectionConfig('REVIEWS'), heading: `${name} reviews` },
  };
  return DEFAULT_SECTION_ORDER.map((type) => ({ type, config: cfg[type] ?? defaultSectionConfig(type) }));
}

/** 1× / 2× / 3× tiers derived from the variant price (10% and 15% off). */
export function exampleTiers(unitPrice: number, comparePrice: number | null, image: string) {
  const base = Math.max(0, unitPrice);
  const cmp = comparePrice && comparePrice > base ? comparePrice : null;
  const round10 = (n: number) => Math.round(n / 10) * 10;
  return [
    { label: '1x Single pack', badgeText: '', qty: 1, price: base, compareAtPrice: cmp, perUnitLabel: '', freeShipping: false, thumbnailUrl: image, giftText: '', isDefault: true, sortOrder: 0 },
    { label: '2x Duo pack', badgeText: 'Most popular', qty: 2, price: round10(base * 2 * 0.9), compareAtPrice: (cmp ?? base) * 2, perUnitLabel: '', freeShipping: true, thumbnailUrl: image, giftText: '', isDefault: false, sortOrder: 1 },
    { label: '3x Family pack', badgeText: 'Best value', qty: 3, price: round10(base * 3 * 0.85), compareAtPrice: (cmp ?? base) * 3, perUnitLabel: '', freeShipping: true, thumbnailUrl: image, giftText: 'Free gift included', isDefault: false, sortOrder: 2 },
  ];
}
