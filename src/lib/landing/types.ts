import type { LandingSection, SectionType } from './sections';
import type { ComboItem, TierItem } from './combo';

/** Serializable shapes passed from server components to client components. */

export type ActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

export const REVIEW_SOURCES = ['MESSENGER', 'WHATSAPP', 'FACEBOOK', 'WEBSITE', 'MANUAL'] as const;
export type ReviewSource = (typeof REVIEW_SOURCES)[number];
export const REVIEW_SOURCE_LABEL: Record<ReviewSource, string> = {
  MESSENGER: 'Messenger', WHATSAPP: 'WhatsApp', FACEBOOK: 'Facebook', WEBSITE: 'Website', MANUAL: 'Verified',
};

export type ReviewDTO = {
  id: string;
  reviewerName: string;
  rating: number;
  title: string;
  comment: string;
  source: ReviewSource;
  avatarUrl: string;
  screenshotUrls: string[];
  verifiedLabel: string;
  isFeatured: boolean;
  shared: boolean; // attached to the product (all its landing pages), not only this page
};

export type TierDTO = {
  id: string;
  label: string;
  badgeText: string;
  qty: number;
  price: number;
  compareAtPrice: number | null;
  perUnitLabel: string;
  freeShipping: boolean;
  thumbnailUrl: string;
  giftText: string;
  isDefault: boolean;
  isCombo: boolean; // multi-product combo (comboItems) vs single product × qty
  items: TierItem[]; // resolved lines (always filled: single tiers have one line)
};

/** Discriminated union: narrowing on `type` narrows `config`. */
export type AnySection = { [K in SectionType]: LandingSection<K> }[SectionType];

export type AdminTier = TierDTO & { active: boolean; comboItems: ComboItem[] };
export type AdminProduct = {
  id: string; name: string; images: string[]; status: string;
  variants: { id: string; name: string; price: number; comparePrice: number | null; stock: number; images: string[] }[];
};
export type AdminLandingData = {
  id: string; slug: string; title: string; published: boolean; previewToken: string;
  productId: string | null; variantId: string | null; accentColor: string; ctaLabel: string; showStockBadge: boolean;
  seoTitle: string; seoDescription: string; ogImageUrl: string;
  sections: AnySection[]; tiers: AdminTier[]; reviews: ReviewDTO[]; products: AdminProduct[]; orders: number;
};

export type LandingViewData = {
  id: string;
  slug: string;
  title: string;
  accent: string;
  ctaLabel: string;
  preview: boolean;
  previewToken: string | null; // only sent in preview mode (reviews API auth)
  product: { id: string; name: string; images: string[] } | null;
  variant: { id: string; price: number; comparePrice: number | null; stock: number; lowStockAt: number } | null;
  showStockBadge: boolean;
  tiers: TierDTO[];
  sections: AnySection[];
  reviews: { items: ReviewDTO[]; total: number; average: number; sources: ReviewSource[] };
};
