'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { DEFAULTS, restoreSecrets, type SettingKey } from '@/lib/settings';
import { slugify } from '@/lib/utils';
import { guard } from './_guard';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#EEF3F2');
const heroSchema = z.object({
  id: z.string().optional(), title: z.string().trim().min(1, 'Title is required').max(120), subtitle: z.string().trim().max(240).default(''),
  ctaLabel: z.string().trim().max(40).default(''), ctaHref: z.string().trim().max(300).default(''), imageUrl: z.string().default(''),
  bgColor: color, active: z.boolean().default(true),
});

export async function saveHeroSlide(input: unknown) {
  return guard('content.manage', async () => {
    const p = heroSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const { id, ...d } = p.data;
    if (id) await db.heroSlide.update({ where: { id }, data: d });
    else { const max = await db.heroSlide.aggregate({ _max: { sortOrder: true } }); await db.heroSlide.create({ data: { ...d, sortOrder: (max._max.sortOrder ?? 0) + 1 } }); }
    return {};
  });
}
export async function deleteHeroSlide(id: string) { return guard('content.manage', async () => { await db.heroSlide.delete({ where: { id } }); return {}; }); }
export async function reorderHeroSlides(ids: string[]) {
  return guard('content.manage', async () => { await db.$transaction(ids.map((id, i) => db.heroSlide.update({ where: { id }, data: { sortOrder: i } }))); return {}; });
}

const bannerSchema = heroSchema.omit({ ctaHref: true }).extend({ href: z.string().trim().max(300).default('') });
export async function saveBanner(input: unknown) {
  return guard('content.manage', async () => {
    const p = bannerSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const { id, ...d } = p.data;
    if (id) await db.banner.update({ where: { id }, data: d });
    else { const max = await db.banner.aggregate({ _max: { sortOrder: true } }); await db.banner.create({ data: { ...d, slot: 'PROMO', sortOrder: (max._max.sortOrder ?? 0) + 1 } }); }
    return {};
  });
}
export async function deleteBanner(id: string) { return guard('content.manage', async () => { await db.banner.delete({ where: { id } }); return {}; }); }
export async function reorderBanners(ids: string[]) {
  return guard('content.manage', async () => { await db.$transaction(ids.map((id, i) => db.banner.update({ where: { id }, data: { sortOrder: i } }))); return {}; });
}

const pageSchema = z.object({ id: z.string().optional(), title: z.string().trim().min(2, 'Title is required').max(120), slug: z.string().trim().max(80).optional(), content: z.string().max(60000), published: z.boolean() });
export async function savePage(input: unknown) {
  return guard('content.manage', async () => {
    const p = pageSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const d = p.data;
    if (d.id) {
      // core policy slugs are fixed because the footer and checkout link to them
      await db.page.update({ where: { id: d.id }, data: { title: d.title, content: d.content, published: d.published } });
    } else {
      await db.page.create({ data: { title: d.title, slug: slugify(d.slug || d.title), content: d.content, published: d.published } });
    }
    return {};
  });
}
export async function deletePage(id: string) {
  return guard('content.manage', async () => {
    const pg = await db.page.findUnique({ where: { id } });
    if (pg && ['privacy-policy', 'terms-and-conditions', 'cancellation-refund-policy'].includes(pg.slug)) throw new Error('Core policy pages cannot be deleted. Unpublish or edit them instead.');
    await db.page.delete({ where: { id } });
    return {};
  });
}

const KEYS = Object.keys(DEFAULTS) as SettingKey[];
export async function saveSetting(key: string, value: unknown) {
  const perm = key === 'home' ? 'content.manage' : 'settings.manage';
  return guard(perm, async () => {
    if (!KEYS.includes(key as SettingKey)) throw new Error('Unknown settings group.');
    const row = await db.setting.findUnique({ where: { key } });
    const clean = restoreSecrets(value, row?.value);
    await db.setting.upsert({ where: { key }, update: { value: clean as never }, create: { key, value: clean as never } });
    return {};
  });
}
