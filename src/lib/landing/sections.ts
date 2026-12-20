import { z } from 'zod';

/** Section types + Zod-validated JSON config. Unknown / broken config falls back to defaults, so a bad row never breaks a live page. */

export const SECTION_TYPES = ['OFFER_BANNER', 'HERO', 'FAQ', 'FEATURES', 'GALLERY', 'GUARANTEE', 'REVIEWS', 'CUSTOM'] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const SECTION_LABELS: Record<SectionType, string> = {
  OFFER_BANNER: 'Top offer banner',
  HERO: 'Hero & combo box',
  FAQ: 'FAQ accordion',
  FEATURES: 'Feature / problem-solution blocks',
  GALLERY: 'Real-life gallery',
  GUARANTEE: 'Guarantee / promise',
  REVIEWS: 'Reviews',
  CUSTOM: 'Custom HTML / Markdown / spacer',
};

const str = (max: number, def = '') => z.string().trim().max(max).default(def);
const url = () => z.string().trim().max(1000).default('');
const tone = z.enum(['light', 'dark']).default('light');
const color = (def: string) => z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/).default(def);

export const sectionSchemas = {
  OFFER_BANNER: z.object({
    text: str(120, 'FREE DELIVERY'),
    bgColor: color('#0F3D5E'),
    textColor: color('#FFFFFF'),
    countdown: z.boolean().default(false),
    countdownMode: z.enum(['FIXED', 'EVERGREEN']).default('EVERGREEN'),
    countdownEndsAt: str(40), // ISO, used when FIXED
    evergreenMinutes: z.number().int().min(1).max(10080).default(180), // per-visitor timer, used when EVERGREEN
  }),
  HERO: z.object({
    images: z.array(url()).max(20).default([]), // empty = product images
    ratingValue: z.number().min(0).max(5).default(4.9),
    ratingCount: z.number().int().min(0).max(1_000_000).default(0),
    ratingText: str(80, 'happy customers'),
    title: str(160), // empty = product name
    bullets: z.array(z.object({ icon: str(8), text: str(160) })).max(12).default([]),
    comboHeading: str(80, 'Choose your pack'),
    trustBadges: z.array(z.enum(['COD', 'BKASH', 'NAGAD', 'VISA', 'MASTERCARD', 'AMEX', 'SSL'])).max(10).default(['COD', 'BKASH', 'NAGAD']),
    trustNote: str(160),
  }),
  FAQ: z.object({
    heading: str(120, 'FAQ'),
    tone: z.enum(['light', 'dark']).default('dark'),
    items: z.array(z.object({ q: str(300), a: str(3000) })).max(40).default([]),
  }),
  FEATURES: z.object({
    blocks: z
      .array(
        z.object({
          heading: str(200),
          body: str(3000),
          imageUrl: url(),
          imageSide: z.enum(['left', 'right']).default('right'),
          tone,
          beforeLabel: str(40),
          afterLabel: str(40),
        }),
      )
      .max(12)
      .default([]),
  }),
  GALLERY: z.object({
    heading: str(120, 'See it in real life'),
    tone: z.enum(['light', 'dark']).default('dark'),
    items: z.array(z.object({ url: url(), kind: z.enum(['image', 'video']).default('image'), caption: str(200) })).max(40).default([]),
  }),
  GUARANTEE: z.object({
    imageUrl: url(),
    badgeUrl: url(),
    highlight: str(80, '7-Day Guarantee:'),
    headline: str(160, 'Our promise'),
    body: str(3000),
    footnote: str(200),
    tone,
  }),
  REVIEWS: z.object({
    heading: str(120, 'Customer reviews'),
    subheading: str(200, 'What our customers are saying'),
    pageSize: z.number().int().min(3).max(30).default(9),
    showSummary: z.boolean().default(true),
    showSourceFilter: z.boolean().default(true),
    includeProductReviews: z.boolean().default(true), // also show reviews attached to the product (shared across pages)
  }),
  CUSTOM: z.object({
    mode: z.enum(['markdown', 'html', 'spacer']).default('markdown'),
    content: str(20000),
    height: z.number().int().min(0).max(400).default(32),
    tone,
  }),
} satisfies Record<SectionType, z.ZodTypeAny>;

export type SectionConfigMap = { [K in SectionType]: z.output<(typeof sectionSchemas)[K]> };
export type SectionConfig<K extends SectionType = SectionType> = SectionConfigMap[K];

export type LandingSection<K extends SectionType = SectionType> = {
  id: string;
  type: K;
  order: number;
  enabled: boolean;
  config: SectionConfigMap[K];
};

export const isSectionType = (t: string): t is SectionType => (SECTION_TYPES as readonly string[]).includes(t);

export function defaultSectionConfig<K extends SectionType>(type: K): SectionConfigMap[K] {
  return sectionSchemas[type].parse({}) as SectionConfigMap[K];
}

/** Lenient parse for rendering: never throws. */
export function parseSectionConfig<K extends SectionType>(type: K, raw: unknown): SectionConfigMap[K] {
  const r = sectionSchemas[type].safeParse(raw ?? {});
  return (r.success ? r.data : defaultSectionConfig(type)) as SectionConfigMap[K];
}

/** Strict parse for admin saves: throws a readable error. */
export function validateSectionConfig<K extends SectionType>(type: K, raw: unknown): SectionConfigMap[K] {
  const r = sectionSchemas[type].safeParse(raw ?? {});
  if (!r.success) {
    const i = r.error.issues[0];
    throw new Error(`${SECTION_LABELS[type]}: ${i ? `${i.path.join('.') || 'config'} – ${i.message}` : 'invalid config'}`);
  }
  return r.data as SectionConfigMap[K];
}

/** Default stack for a new page (mirrors the reference layout). */
export const DEFAULT_SECTION_ORDER: SectionType[] = ['OFFER_BANNER', 'HERO', 'FAQ', 'FEATURES', 'GALLERY', 'GUARANTEE', 'REVIEWS'];
