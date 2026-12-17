import { cache } from 'react';
import { db } from './db';

export const MASK = '••••••••';
const SECRET_KEYS = new Set([
  'apiKey', 'secretKey', 'clientSecret', 'password', 'accessToken', 'storePassword', 'capiToken', 'apiSecret',
]);

export const DEFAULTS = {
  store: {
    name: 'BabyNest',
    tagline: 'Everything for your little one',
    logoUrl: '',
    logoCompactUrl: '',
    faviconUrl: '',
    phone: '+880 1700-000000',
    email: 'hello@babynest.example',
    address: 'House 12, Road 5, Dhanmondi, Dhaka 1209',
    whatsapp: '',
    facebook: '',
    instagram: '',
    youtube: '',
    announcement: 'Free delivery on orders over ৳3,000 · Cash on Delivery available',
    footerAbout:
      'BabyNest is a trusted home for baby care, nursery and parenting essentials. Our sub-brands, including Nestlya Digital, share one promise: safe, thoughtful products for growing families.',
    freeShippingOver: 3000,
    shippingInsideDhaka: 70,
    shippingOutsideDhaka: 130,
    metaTitle: 'BabyNest — Baby care & parenting essentials',
    metaDescription: 'Shop safe, thoughtful baby products from BabyNest and its sub-brands. Fast delivery across Bangladesh.',
  },
  home: {
    sections: { brands: true, categories: true, tabs: true, promos: true, features: true, reviews: true, app: true, story: true, ages: true },
    hero: {
      enabled: true,
      eyebrow: 'শীতকালীন সংগ্রহ ২০২৬',
      headline: 'প্রতিটি শৈশব হোক গল্পে ভরা',
      subtext: 'যত্ন করে বাছাই করা বই ও খেলনা, শিশুর প্রতিটি দিনকে আরও সুন্দর করার জন্য।',
      ctaLabel: 'কালেকশন দেখুন', ctaHref: '/shop',
      link2Label: 'সেরা বিক্রিত →', link2Href: '#best',
      imageUrl: '',
    },
    categoriesTitle: 'কেনাকাটা করুন',
    categoriesLinkLabel: 'সব দেখুন',
    itemsLabel: 'আইটেম',
    giftTile: { eyebrow: 'উপহার', title: 'জন্মদিন ও নবজাতকের গিফট সেট', href: '/shop' },
    tabsTitle: 'এই সপ্তাহের প্রিয়',
    story: { eyebrow: 'NESTLYA DIGITAL', title: 'খেলতে খেলতে শেখার একটি নতুন জগৎ', ctaLabel: 'কালেকশন দেখুন', ctaHref: '/shop', imageUrl: '' },
    storyPoints: [
      { title: 'বয়স উপযোগী কনটেন্ট', text: 'প্রতিটি আইটেম শিশু-বিকাশের ধাপ মেনে বাছাই করা।' },
      { title: 'নিরাপদ ও টেকসই উপাদান', text: 'বিষমুক্ত রঙ, মসৃণ কিনারা, দীর্ঘস্থায়ী মান।' },
      { title: 'অভিভাবকদের যাচাই', text: 'আমাদের টিমের মায়েরা নিজে ব্যবহার করে দেখে তবেই তুলে দেন।' },
    ] as { title: string; text: string }[],
    agesTitle: 'বয়স অনুযায়ী বাছাই',
    ageItems: [
      { n: '০–১', label: 'নবজাতক', href: '/shop' },
      { n: '১–৩', label: 'হামাগুড়ি ও হাঁটা', href: '/shop' },
      { n: '৩–৫', label: 'খেলা ও শেখা', href: '/shop' },
      { n: '৫+', label: 'পড়া ও আবিষ্কার', href: '/shop' },
    ] as { n: string; label: string; href: string }[],
    tabLabels: { best: 'Weekly Best Selling Items', most: 'Most Selling Products', foryou: 'Just for you' },
    featuresTitle: 'Why Choose Us',
    features: [
      { icon: 'truck', title: 'Fast Delivery', text: 'Quick dispatch with trusted couriers across Bangladesh.' },
      { icon: 'shield', title: 'Baby-Safe Quality', text: 'Carefully selected products you can trust around your little one.' },
      { icon: 'heart', title: 'Made With Care', text: 'Every item is checked by parents on our team before it ships.' },
      { icon: 'refresh', title: 'Easy Returns', text: 'Simple exchange and return policy if something is not right.' },
    ] as { icon: string; title: string; text: string }[],
    reviewsTitle: 'Loved by parents',
    reviews: [
      { name: 'Nusrat J.', rating: 5, text: 'Delivery was quick and the quality is lovely. My baby loves the soft blanket!' },
      { name: 'Tanvir A.', rating: 5, text: 'Great packaging and honest descriptions. Will order again.' },
      { name: 'Sadia R.', rating: 4, text: 'Customer support helped me pick the right size. Very kind team.' },
    ] as { name: string; rating: number; text: string }[],
    app: { title: 'Order faster on Messenger', subtitle: 'Message us your needs and our team will help you place the perfect order.', ctaLabel: 'Chat with us', ctaHref: '', imageUrl: '' },
  },
  payments: {
    cod: { enabled: true, label: 'Cash on Delivery', instructions: 'Pay in cash when your parcel arrives.' },
    bkash: {
      enabled: false, label: 'bKash (Personal)', number: '', accountType: 'Personal',
      instructions: 'Open bKash → Send Money → enter the number above → send the total amount → paste the Transaction ID (TrxID) below.',
    },
    nagad: {
      enabled: false, label: 'Nagad (Personal)', number: '', accountType: 'Personal',
      instructions: 'Open Nagad → Send Money → enter the number above → send the total amount → paste the Transaction ID below.',
    },
    sslcommerz: { enabled: false, label: 'Card / Mobile Banking (SSLCommerz)', storeId: '', storePassword: '', sandbox: true },
    epay: { enabled: false, label: 'ePay', merchantId: '', apiKey: '', endpoint: '', sandbox: true },
  },
  couriers: {
    defaultProvider: 'MOCK',
    steadfast: { enabled: false, apiKey: '', secretKey: '', baseUrl: 'https://portal.steadfast.com.bd/api/v1' },
    pathao: {
      enabled: false, clientId: '', clientSecret: '', username: '', password: '', storeId: '',
      baseUrl: 'https://api-hermes.pathao.com',
    },
    redx: { enabled: false, accessToken: '', baseUrl: 'https://openapi.redx.com.bd/v1.0.0-beta', pickupStoreId: '' },
    mock: { enabled: true },
  },
  tracking: {
    enabled: false,
    pixelId: '',
    capiEnabled: false,
    capiToken: '',
    testEventCode: '',
    gtmEnabled: false,
    gtmId: '',
    ga4Enabled: false,
    ga4Id: '',
    gscEnabled: false,
    gscSnippet: '',
  },
};

export type SettingKey = keyof typeof DEFAULTS;
export type Settings<K extends SettingKey> = (typeof DEFAULTS)[K];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined || over === null ? base : (over as T));
  const out: Record<string, unknown> = { ...base };
  for (const k of Object.keys(over)) out[k] = k in base ? deepMerge((base as Record<string, unknown>)[k], over[k]) : over[k];
  return out as T;
}

export const getSetting = cache(async <K extends SettingKey>(key: K): Promise<Settings<K>> => {
  try {
    const row = await db.setting.findUnique({ where: { key } });
    return deepMerge(DEFAULTS[key], row?.value) as Settings<K>;
  } catch {
    return DEFAULTS[key];
  }
});

export function maskSecrets<T>(v: T): T {
  if (Array.isArray(v)) return v.map(maskSecrets) as unknown as T;
  if (!isObj(v)) return v;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(v)) {
    out[k] = SECRET_KEYS.has(k) && typeof val === 'string' && val ? MASK : maskSecrets(val);
  }
  return out as T;
}

/** Keeps stored secrets when the form sends the mask back unchanged. */
export function restoreSecrets(incoming: unknown, stored: unknown): unknown {
  if (Array.isArray(incoming)) return incoming;
  if (!isObj(incoming)) return incoming;
  const out: Record<string, unknown> = {};
  for (const [k, val] of Object.entries(incoming)) {
    const old = isObj(stored) ? stored[k] : undefined;
    out[k] = SECRET_KEYS.has(k) && val === MASK ? (typeof old === 'string' ? old : '') : restoreSecrets(val, old);
  }
  return out;
}

/** Public subset safe to send to the browser. */
export async function getPublicPayments() {
  const p = await getSetting('payments');
  const a = p.sslcommerz;
  return {
    cod: { enabled: p.cod.enabled, label: p.cod.label, instructions: p.cod.instructions },
    bkash: { enabled: p.bkash.enabled && !!p.bkash.number, label: p.bkash.label, number: p.bkash.number, instructions: p.bkash.instructions, accountType: p.bkash.accountType },
    nagad: { enabled: p.nagad.enabled && !!p.nagad.number, label: p.nagad.label, number: p.nagad.number, instructions: p.nagad.instructions, accountType: p.nagad.accountType },
    sslcommerz: { enabled: a.enabled && !!a.storeId && !!a.storePassword, label: a.label },
    epay: { enabled: false, label: p.epay.label },
  };
}
export type PublicPayments = Awaited<ReturnType<typeof getPublicPayments>>;
