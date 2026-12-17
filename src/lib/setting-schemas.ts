import { ICON_OPTIONS } from '@/components/ui/Icon';

export type Field = {
  path: string; label: string;
  type: 'text' | 'password' | 'textarea' | 'number' | 'toggle' | 'select' | 'image' | 'list';
  help?: string; placeholder?: string; options?: { value: string; label: string }[]; itemFields?: Field[]; itemLabel?: string; half?: boolean;
};
export type Section = { title: string; description?: string; fields: Field[] };

const t = (path: string, label: string, extra: Partial<Field> = {}): Field => ({ path, label, type: 'text', ...extra });
const tg = (path: string, label: string, extra: Partial<Field> = {}): Field => ({ path, label, type: 'toggle', ...extra });

export const STORE_SCHEMA: Section[] = [
  { title: 'Brand & contact', description: 'Shown in the header, footer and order pages.', fields: [
    { path: 'logoUrl', label: 'Main logo (footer, login, fallback)', type: 'image', help: 'Upload your logo (PNG with transparent background, SVG or WebP). Empty = built-in BabyNest logo.' },
    { path: 'logoCompactUrl', label: 'Header / admin logo (optional, wide)', type: 'image', help: 'Optional wide version (e.g. wordmark only) used in the top bar and admin sidebar. Empty = built-in wordmark, or the main logo if you uploaded one.' },
    { path: 'faviconUrl', label: 'Favicon (browser tab icon)', type: 'image', help: 'Square PNG, at least 64×64. Empty = built-in icon.' },
    t('name', 'Store name', { half: true }), t('tagline', 'Tagline', { half: true }),
    t('phone', 'Phone', { half: true }), t('email', 'Email', { half: true }), t('address', 'Address'), t('whatsapp', 'WhatsApp number', { half: true, help: 'With country code, e.g. 8801700000000' }),
    t('facebook', 'Facebook page URL', { half: true }), t('instagram', 'Instagram URL', { half: true }), t('youtube', 'YouTube URL', { half: true }),
  ] },
  { title: 'Delivery charges', description: 'Used at checkout. Manual admin orders can override the delivery charge.', fields: [
    { path: 'shippingInsideDhaka', label: 'Inside Dhaka (৳)', type: 'number', half: true }, { path: 'shippingOutsideDhaka', label: 'Outside Dhaka (৳)', type: 'number', half: true },
    { path: 'freeShippingOver', label: 'Free delivery over (৳)', type: 'number', help: 'Set 0 to disable free delivery.' },
  ] },
  { title: 'Announcement & footer', fields: [
    t('announcement', 'Top announcement bar', { help: 'Leave empty to hide.' }),
    { path: 'footerAbout', label: 'Footer brand overview', type: 'textarea' },
  ] },
  { title: 'Search engine (SEO)', fields: [t('metaTitle', 'Default page title'), { path: 'metaDescription', label: 'Default description', type: 'textarea' }] },
];

export const HOME_SCHEMA: Section[] = [
  { title: 'Hero', description: 'Top banner of the home page. Image empty = built-in illustration.', fields: [
    tg('hero.enabled', 'Use this hero (off = old hero slider)'),
    t('hero.eyebrow', 'Small label above headline'), t('hero.headline', 'Headline'), { path: 'hero.subtext', label: 'Sub text', type: 'textarea' },
    t('hero.ctaLabel', 'Button label', { half: true }), t('hero.ctaHref', 'Button link', { half: true, placeholder: '/shop' }),
    t('hero.link2Label', 'Second link label', { half: true }), t('hero.link2Href', 'Second link target', { half: true, placeholder: '#best' }),
    { path: 'hero.imageUrl', label: 'Hero image (portrait works best)', type: 'image' },
  ] },
  { title: 'Section titles & gift tile', fields: [
    t('categoriesTitle', 'Categories title', { half: true }), t('categoriesLinkLabel', 'Categories “view all” link', { half: true }), t('itemsLabel', 'Word after category count (e.g. items)', { half: true }), t('tabsTitle', 'Product tabs title', { half: true }), t('agesTitle', 'Age section title'),
    t('giftTile.eyebrow', 'Wide tile label', { half: true }), t('giftTile.title', 'Wide tile title', { half: true }), t('giftTile.href', 'Wide tile link'),
  ] },
  { title: 'Story block (sub-brand)', fields: [
    tg('sections.story', 'Show story block'), t('story.eyebrow', 'Label', { half: true }), t('story.title', 'Title', { half: true }),
    t('story.ctaLabel', 'Button label', { half: true }), t('story.ctaHref', 'Button link', { half: true }), { path: 'story.imageUrl', label: 'Image (optional)', type: 'image' },
    { path: 'storyPoints', label: 'Points', type: 'list', itemLabel: 'point', itemFields: [t('title', 'Title'), { path: 'text', label: 'Text', type: 'textarea' }] },
  ] },
  { title: 'Age cards', fields: [
    tg('sections.ages', 'Show age section'),
    { path: 'ageItems', label: 'Cards', type: 'list', itemLabel: 'card', itemFields: [t('n', 'Big text', { half: true }), t('label', 'Label', { half: true }), t('href', 'Link')] },
  ] },
  { title: 'Show / hide sections', fields: [
    tg('sections.brands', 'Sub-brand showcase', { half: true }), tg('sections.categories', 'Popular categories', { half: true }), tg('sections.tabs', 'Product tabs', { half: true }),
    tg('sections.promos', 'Promo banners (3 cards)', { half: true }), tg('sections.features', '“Why choose us” cards', { half: true }), tg('sections.reviews', 'Customer reviews', { half: true }), tg('sections.app', 'Wide promo banner', { half: true }),
  ] },
  { title: 'Product tab labels', fields: [t('tabLabels.best', 'Tab 1 (last 7 days best sellers)', { half: true }), t('tabLabels.most', 'Tab 2 (all-time best sellers)', { half: true }), t('tabLabels.foryou', 'Tab 3 (featured / newest)', { half: true })] },
  { title: '“Why choose us” cards', fields: [t('featuresTitle', 'Section title'), { path: 'features', label: 'Cards', type: 'list', itemLabel: 'card', itemFields: [
    { path: 'icon', label: 'Icon', type: 'select', options: ICON_OPTIONS, half: true }, t('title', 'Title', { half: true }), { path: 'text', label: 'Text', type: 'textarea' },
  ] }] },
  { title: 'Customer reviews', fields: [t('reviewsTitle', 'Section title'), { path: 'reviews', label: 'Reviews', type: 'list', itemLabel: 'review', itemFields: [
    t('name', 'Customer name', { half: true }), { path: 'rating', label: 'Rating (1-5)', type: 'number', half: true }, { path: 'text', label: 'Review text', type: 'textarea' },
  ] }] },
  { title: 'Wide promo banner', description: 'Shown near the bottom of the homepage.', fields: [
    { path: 'app.imageUrl', label: 'Image', type: 'image' }, t('app.title', 'Title'), { path: 'app.subtitle', label: 'Subtitle', type: 'textarea' }, t('app.ctaLabel', 'Button label', { half: true }), t('app.ctaHref', 'Button link', { half: true, placeholder: 'https://m.me/yourpage' }),
  ] },
];

const method = (k: string, name: string, extra: Field[] = []): Field[] => [
  tg(`${k}.enabled`, `Enable ${name}`), t(`${k}.label`, 'Checkout label', { half: true }), ...extra,
];
export const PAYMENTS_SCHEMA: Section[] = [
  { title: 'Cash on Delivery', fields: [...method('cod', 'COD'), { path: 'cod.instructions', label: 'Customer message', type: 'textarea' }] },
  { title: 'bKash (personal)', description: 'Manual flow: the customer sends money to your personal number and submits the TrxID. The order is marked “verification pending” until your team confirms it in Orders.', fields: [
    ...method('bkash', 'bKash'), t('bkash.number', 'bKash number', { half: true, placeholder: '01XXXXXXXXX' }), { path: 'bkash.accountType', label: 'Account type', type: 'select', half: true, options: ['Personal', 'Agent', 'Merchant'].map((v) => ({ value: v, label: v })) }, { path: 'bkash.instructions', label: 'Payment instructions', type: 'textarea' },
  ] },
  { title: 'Nagad (personal)', fields: [
    ...method('nagad', 'Nagad'), t('nagad.number', 'Nagad number', { half: true, placeholder: '01XXXXXXXXX' }), { path: 'nagad.accountType', label: 'Account type', type: 'select', half: true, options: ['Personal', 'Agent', 'Merchant'].map((v) => ({ value: v, label: v })) }, { path: 'nagad.instructions', label: 'Payment instructions', type: 'textarea' },
  ] },
  { title: 'SSLCommerz (cards & mobile banking)', description: 'Upgrade path from personal bKash/Nagad. Callback URLs to register in the SSLCommerz panel: https://YOUR-DOMAIN/api/payments/sslcommerz/success, /fail, /cancel and /ipn', fields: [
    ...method('sslcommerz', 'SSLCommerz'), t('sslcommerz.storeId', 'Store ID', { half: true }), { path: 'sslcommerz.storePassword', label: 'Store password', type: 'password', half: true }, tg('sslcommerz.sandbox', 'Sandbox / test mode'),
  ] },
  { title: 'ePay (credentials hook)', description: 'Stores your ePay credentials so an adapter can be connected later. It is not selectable at checkout until an adapter is added in code (src/lib/payments).', fields: [
    tg('epay.enabled', 'Save as enabled'), t('epay.merchantId', 'Merchant ID', { half: true }), { path: 'epay.apiKey', label: 'API key', type: 'password', half: true }, t('epay.endpoint', 'API endpoint URL'), tg('epay.sandbox', 'Sandbox / test mode'),
  ] },
];

export const COURIERS_SCHEMA: Section[] = [
  { title: 'General', fields: [{ path: 'defaultProvider', label: 'Default courier', type: 'select', options: ['MOCK', 'STEADFAST', 'PATHAO', 'REDX'].map((v) => ({ value: v, label: v })) }, tg('mock.enabled', 'Mock courier (test bookings without a real courier)')] },
  { title: 'Steadfast', fields: [tg('steadfast.enabled', 'Enable Steadfast'), { path: 'steadfast.apiKey', label: 'API key', type: 'password', half: true }, { path: 'steadfast.secretKey', label: 'Secret key', type: 'password', half: true }, t('steadfast.baseUrl', 'API base URL')] },
  { title: 'Pathao', fields: [tg('pathao.enabled', 'Enable Pathao'), t('pathao.clientId', 'Client ID', { half: true }), { path: 'pathao.clientSecret', label: 'Client secret', type: 'password', half: true }, t('pathao.username', 'Merchant email', { half: true }), { path: 'pathao.password', label: 'Merchant password', type: 'password', half: true }, t('pathao.storeId', 'Store ID', { half: true }), t('pathao.baseUrl', 'API base URL', { half: true, help: 'Sandbox: https://courier-api-sandbox.pathao.com' })] },
  { title: 'RedX', fields: [tg('redx.enabled', 'Enable RedX'), { path: 'redx.accessToken', label: 'Access token', type: 'password' }, t('redx.pickupStoreId', 'Pickup store ID (optional)', { half: true }), t('redx.baseUrl', 'API base URL', { half: true, help: 'Sandbox: https://sandbox.redx.com.bd/v1.0.0-beta' })] },
];

export const TRACKING_SCHEMA: Section[] = [
  { title: 'Meta Pixel & Conversions API', description: 'Fires on customer storefront activity and customer checkout orders only. Orders created manually in Admin never fire Pixel or CAPI events.', fields: [
    tg('enabled', 'Enable tracking'), t('pixelId', 'Facebook Pixel ID', { half: true, placeholder: '1234567890' }), tg('capiEnabled', 'Send server-side events (CAPI)'),
    { path: 'capiToken', label: 'Conversions API access token', type: 'password' }, t('testEventCode', 'Test event code (optional)', { help: 'From Events Manager → Test events. Clear it when you go live.' }),
  ] },
  { title: 'Google Tag Manager', fields: [tg('gtmEnabled', 'Enable GTM'), t('gtmId', 'Container ID', { placeholder: 'GTM-XXXXXXX' })] },
  { title: 'Google Analytics 4', fields: [tg('ga4Enabled', 'Enable GA4'), t('ga4Id', 'Measurement ID', { placeholder: 'G-XXXXXXXXXX' }), ] },
  { title: 'Google Search Console', fields: [tg('gscEnabled', 'Add verification tag'), { path: 'gscSnippet', label: 'Verification meta tag or token', type: 'textarea', help: 'Paste the full <meta name="google-site-verification" …> tag or just the content value.' }] },
];
