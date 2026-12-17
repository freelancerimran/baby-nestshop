import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { PRIVACY, TERMS, REFUND } from './legal';

const db = new PrismaClient();
const demo = process.argv.includes('--demo');

const ALL = ['orders.view','orders.create','orders.edit','orders.discount','orders.verify_payment','orders.courier','orders.cancel','products.view','products.manage','stock.view','stock.adjust','shipments.manage','reports.view','content.manage','settings.manage','users.manage'];

async function essentials() {
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@babynest.test').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
  await db.user.upsert({
    where: { email }, update: {},
    create: { name: 'Store Admin', email, passwordHash: await bcrypt.hash(password, 10), role: 'ADMIN', permissions: ALL },
  });
  console.log(`✔ Admin user: ${email}`);

  await db.brand.upsert({
    where: { slug: 'nestlya-digital' }, update: {},
    create: { name: 'Nestlya Digital', slug: 'nestlya-digital', description: 'Nestlya Digital is a BabyNest sub-brand: thoughtful, digital-first products and gifts for modern families.', sortOrder: 1 },
  });
  const cats = ['Baby Care', 'Clothing', 'Toys & Play', 'Feeding', 'Nursery'];
  for (const [i, name] of cats.entries()) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    await db.category.upsert({ where: { slug }, update: {}, create: { name, slug, sortOrder: i } });
  }
  const pages = [
    { slug: 'privacy-policy', title: 'Privacy Policy', content: PRIVACY },
    { slug: 'terms-and-conditions', title: 'Terms & Conditions', content: TERMS },
    { slug: 'cancellation-refund-policy', title: 'Cancellation, Return & Refund Policy', content: REFUND },
  ];
  for (const p of pages) await db.page.upsert({ where: { slug: p.slug }, update: {}, create: p });

  if ((await db.heroSlide.count()) === 0) {
    await db.heroSlide.createMany({ data: [
      { title: 'Everything for your little one', subtitle: 'Safe, soft and thoughtfully chosen essentials from BabyNest.', ctaLabel: 'Shop now', ctaHref: '/shop', bgColor: '#FCE4EB', sortOrder: 0 },
      { title: 'Meet Nestlya Digital', subtitle: 'A new BabyNest sub-brand made for modern families.', ctaLabel: 'Explore the brand', ctaHref: '/brand/nestlya-digital', bgColor: '#E8F1E6', sortOrder: 1 },
      { title: 'Free delivery over ৳3,000', subtitle: 'Cash on Delivery, bKash and Nagad accepted.', ctaLabel: 'Start shopping', ctaHref: '/shop', bgColor: '#FFF1CF', sortOrder: 2 },
    ] });
  }
  if ((await db.banner.count()) === 0) {
    await db.banner.createMany({ data: [
      { title: 'New parent? Start here', subtitle: 'Hand-picked newborn essentials.', ctaLabel: 'Shop newborn', href: '/shop', bgColor: '#FDE8EE', sortOrder: 0 },
      { title: 'Free delivery over ৳3,000', subtitle: 'Across Bangladesh.', ctaLabel: 'Shop now', href: '/shop', bgColor: '#E8F1E6', sortOrder: 1 },
      { title: 'Safe for little ones', subtitle: 'Quality you can trust.', ctaLabel: 'Learn more', href: '/shop', bgColor: '#FFF1CF', sortOrder: 2 },
    ] });
  }
  await db.counter.upsert({ where: { name: 'order' }, update: {}, create: { name: 'order', value: 1000 } });
}

// deterministic PRNG so demo data is repeatable
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];

async function demoData() {
  if ((await db.product.count()) > 0) { console.log('• Products exist, skipping demo data.'); return; }
  const cat = async (slug: string) => (await db.category.findUniqueOrThrow({ where: { slug } })).id;
  const nestlya = (await db.brand.findUniqueOrThrow({ where: { slug: 'nestlya-digital' } })).id;
  type P = { name: string; cat: string; brand?: boolean; featured?: boolean; v: { name?: string; price: number; compare?: number; cost: number; stock: number }[] };
  const products: P[] = [
    { name: 'Soft Cotton Baby Blanket', cat: 'nursery', featured: true, v: [{ name: 'Pink', price: 1290, compare: 1590, cost: 720, stock: 40 }, { name: 'Blue', price: 1290, compare: 1590, cost: 720, stock: 25 }] },
    { name: 'Newborn Onesie Set (3 pcs)', cat: 'clothing', featured: true, v: [{ name: '0-3 months', price: 990, cost: 520, stock: 30 }, { name: '3-6 months', price: 1050, cost: 560, stock: 22 }, { name: '6-9 months', price: 1090, cost: 590, stock: 4 }] },
    { name: 'Anti-Colic Feeding Bottle 240ml', cat: 'feeding', v: [{ price: 790, compare: 950, cost: 410, stock: 55 }] },
    { name: 'Baby Wet Wipes (80 pcs)', cat: 'baby-care', featured: true, v: [{ price: 240, cost: 130, stock: 120 }] },
    { name: 'Gentle Baby Lotion 200ml', cat: 'baby-care', v: [{ price: 520, compare: 600, cost: 290, stock: 60 }] },
    { name: 'Soft Plush Teddy Bear', cat: 'toys-play', v: [{ price: 850, compare: 1100, cost: 430, stock: 3 }] },
    { name: 'Wooden Stacking Rings', cat: 'toys-play', featured: true, v: [{ price: 690, cost: 340, stock: 35 }] },
    { name: 'Silicone Bib with Pocket', cat: 'feeding', v: [{ name: 'Mint', price: 390, cost: 190, stock: 45 }, { name: 'Peach', price: 390, cost: 190, stock: 0 }] },
    { name: 'Baby Diapers Medium (60 pcs)', cat: 'baby-care', v: [{ price: 1450, compare: 1650, cost: 1020, stock: 70 }] },
    { name: 'Nestlya Milestone Cards (digital pack)', cat: 'nursery', brand: true, featured: true, v: [{ price: 299, cost: 20, stock: 500 }] },
    { name: 'Nestlya Baby Journal Printable Set', cat: 'nursery', brand: true, v: [{ price: 399, compare: 499, cost: 25, stock: 500 }] },
    { name: 'Nestlya Bedtime Stories Bundle', cat: 'toys-play', brand: true, v: [{ price: 349, cost: 30, stock: 500 }] },
  ];
  const variants: { id: string; price: number; cost: number; name: string; productId: string; pname: string }[] = [];
  for (const p of products) {
    const slug = p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const prod = await db.product.create({ data: { name: p.name, slug, description: `**${p.name}** from BabyNest.\n\n- Gentle on baby\n- Quality checked\n- Fast delivery across Bangladesh`, categoryId: await cat(p.cat), brandId: p.brand ? nestlya : null, featured: !!p.featured } });
    let i = 0;
    for (const v of p.v) {
      const nv = await db.variant.create({ data: { productId: prod.id, name: v.name ?? 'Default', sku: `BN-${slug.slice(0, 6).toUpperCase()}-${++i}`, price: v.price, comparePrice: v.compare ?? null, costPrice: v.cost, stock: v.stock, sortOrder: i } });
      if (v.stock) await db.stockAdjustment.create({ data: { variantId: nv.id, delta: v.stock, before: 0, after: v.stock, reason: 'Initial stock', refType: 'INITIAL' } });
      variants.push({ id: nv.id, price: v.price, cost: v.cost, name: v.name ?? 'Default', productId: prod.id, pname: p.name });
    }
  }
  console.log(`✔ ${products.length} demo products`);

  const names = ['Nusrat Jahan', 'Tanvir Ahmed', 'Sadia Rahman', 'Imran Hossain', 'Farhana Akter', 'Rakib Hasan', 'Mim Chowdhury', 'Sabbir Khan'];
  const statuses = ['DELIVERED', 'DELIVERED', 'DELIVERED', 'SHIPPED', 'CONFIRMED', 'PENDING', 'CANCELLED', 'RETURNED'] as const;
  const admin = await db.user.findFirst({ where: { role: 'ADMIN' } });
  let counter = 1000;
  for (let d = 59; d >= 0; d--) {
    const n = Math.floor(rnd() * 4) + (d < 10 ? 1 : 0);
    for (let k = 0; k < n; k++) {
      counter++;
      const lines = Array.from(new Set(Array.from({ length: 1 + Math.floor(rnd() * 3) }, () => pick(variants)))).map((v) => ({ v, qty: 1 + Math.floor(rnd() * 2) }));
      const subtotal = lines.reduce((s, l) => s + l.v.price * l.qty, 0);
      const inside = rnd() < 0.6;
      const ship = subtotal >= 3000 ? 0 : inside ? 70 : 130;
      const manual = rnd() < 0.25;
      const method = pick(['COD', 'COD', 'BKASH', 'NAGAD'] as const);
      const status = d < 2 ? pick(['PENDING', 'CONFIRMED'] as const) : pick(statuses);
      const created = new Date(Date.now() - d * 86400000 - Math.floor(rnd() * 40000000));
      const paid = status === 'DELIVERED' || (method !== 'COD' && status !== 'PENDING' && status !== 'CANCELLED');
      await db.order.create({ data: {
        number: `BN-${counter}`, source: manual ? 'ADMIN' : 'STOREFRONT', channel: manual ? pick(['MESSENGER', 'PHONE', 'WHATSAPP']) : 'WEBSITE', status, paymentMethod: method,
        paymentStatus: status === 'CANCELLED' ? 'FAILED' : paid ? 'PAID' : method === 'COD' ? 'UNPAID' : 'PENDING_VERIFICATION',
        trxId: method === 'COD' ? '' : `DEMO${counter}XY`, customerName: pick(names), phone: `017${String(10000000 + Math.floor(rnd() * 89999999))}`,
        address: 'House 12, Road 5, Demo Area', district: inside ? 'Dhaka' : pick(['Chattogram', 'Sylhet', 'Rajshahi']), subtotal, shippingFee: ship, total: subtotal + ship,
        stockDeducted: status !== 'CANCELLED' && status !== 'RETURNED', createdAt: created, createdById: manual ? admin?.id : null,
        items: { create: lines.map((l) => ({ productId: l.v.productId, variantId: l.v.id, name: l.v.pname, variantName: l.v.name === 'Default' ? '' : l.v.name, qty: l.qty, unitPrice: l.v.price, unitCost: l.v.cost })) },
        events: { create: [{ type: 'CREATED', message: 'Order placed (demo data)', createdAt: created }] },
      } });
    }
  }
  await db.counter.update({ where: { name: 'order' }, data: { value: counter } });
  console.log(`✔ demo orders up to BN-${counter}`);

  const first = variants.slice(0, 4);
  await db.shipment.create({ data: {
    ref: 'SHP-DEMO-001', supplier: 'Demo Supplier Ltd', source: 'Guangzhou, China', date: new Date(Date.now() - 20 * 86400000), status: 'RECEIVED', receivedAt: new Date(Date.now() - 15 * 86400000), shippingCost: 18000, otherCost: 6000,
    items: { create: first.map((v) => ({ variantId: v.id, qty: 50, unitCost: v.cost, landedUnitCost: Math.round(v.cost * 1.1) })) },
  } });
  console.log('✔ demo shipment');
}

async function main() {
  await essentials();
  if (demo) await demoData();
  console.log('Done.');
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
