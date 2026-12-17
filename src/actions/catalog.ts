'use server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { slugify } from '@/lib/utils';
import { guard } from './_guard';

const variantSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(60).default('Default'),
  sku: z.string().trim().max(40).optional(),
  price: z.number().int().min(0, 'Price must be 0 or more'),
  comparePrice: z.number().int().min(0).nullable().optional(),
  costPrice: z.number().int().min(0).default(0),
  stock: z.number().int().min(0).default(0), // initial stock for NEW variants only
  lowStockAt: z.number().int().min(0).default(5),
  images: z.array(z.string()).max(8).default([]),
});
const productSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2, 'Product name is required').max(140),
  slug: z.string().trim().max(160).optional(),
  description: z.string().max(10000).default(''),
  categoryId: z.string().nullable().optional(),
  brandId: z.string().nullable().optional(),
  status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']),
  featured: z.boolean().default(false),
  images: z.array(z.string()).max(10).default([]),
  variants: z.array(variantSchema).min(1, 'Add at least one variant / price'),
});

async function uniqueSlug(table: 'product' | 'brand' | 'category', base: string, ignoreId?: string) {
  let slug = slugify(base); let i = 1;
  const model = db[table] as unknown as { findFirst: (a: unknown) => Promise<{ id: string } | null> };
  while (true) {
    const hit = await model.findFirst({ where: { slug, ...(ignoreId ? { id: { not: ignoreId } } : {}) }, select: { id: true } });
    if (!hit) return slug;
    i += 1; slug = `${slugify(base)}-${i}`;
  }
}

export async function saveProduct(input: unknown) {
  return guard('products.manage', async (u) => {
    const p = productSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0]?.message || 'Invalid product');
    const d = p.data;
    const skus = d.variants.map((v) => (v.sku || '').toLowerCase()).filter(Boolean);
    if (new Set(skus).size !== skus.length) throw new Error('Variant SKUs must be unique.');
    const slug = await uniqueSlug('product', d.slug || d.name, d.id);

    const saved = await db.$transaction(async (tx) => {
      const data = {
        name: d.name, slug, description: d.description, categoryId: d.categoryId || null, brandId: d.brandId || null,
        status: d.status, featured: d.featured, images: d.images,
      };
      const product = d.id ? await tx.product.update({ where: { id: d.id }, data }) : await tx.product.create({ data });
      const existing = d.id ? await tx.variant.findMany({ where: { productId: product.id }, select: { id: true } }) : [];
      const keep = new Set(d.variants.map((v) => v.id).filter(Boolean) as string[]);
      const gone = existing.filter((e) => !keep.has(e.id)).map((e) => e.id);
      if (gone.length) await tx.variant.updateMany({ where: { id: { in: gone } }, data: { active: false } });

      let order = 0;
      for (const v of d.variants) {
        const base = {
          name: v.name, sku: v.sku || null, price: v.price, comparePrice: v.comparePrice && v.comparePrice > 0 ? v.comparePrice : null,
          costPrice: v.costPrice, lowStockAt: v.lowStockAt, images: v.images, sortOrder: order++, active: true,
        };
        if (v.id && existing.some((e) => e.id === v.id)) {
          await tx.variant.update({ where: { id: v.id }, data: base });
        } else {
          const nv = await tx.variant.create({ data: { ...base, productId: product.id, stock: v.stock } });
          if (v.stock > 0) await tx.stockAdjustment.create({ data: { variantId: nv.id, delta: v.stock, before: 0, after: v.stock, reason: 'Initial stock', refType: 'INITIAL', userId: u.id } });
        }
      }
      return product;
    });
    return { id: saved.id };
  });
}

export async function deleteProduct(id: string) {
  return guard('products.manage', async () => {
    const used = (await db.orderItem.count({ where: { productId: id } })) + (await db.shipmentItem.count({ where: { variant: { productId: id } } }));
    if (used > 0) { await db.product.update({ where: { id }, data: { status: 'ARCHIVED' } }); return { archived: true }; }
    await db.product.delete({ where: { id } });
    return { archived: false };
  });
}

const taxSchema = z.object({
  id: z.string().optional(), name: z.string().trim().min(2, 'Name is required').max(80), slug: z.string().trim().max(80).optional(),
  description: z.string().max(500).optional(), logoUrl: z.string().optional(), bannerUrl: z.string().optional(),
  sortOrder: z.number().int().default(0), active: z.boolean().default(true),
});

export async function saveBrand(input: unknown) {
  return guard('products.manage', async () => {
    const p = taxSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const d = p.data;
    const data = { name: d.name, slug: await uniqueSlug('brand', d.slug || d.name, d.id), description: d.description ?? '', logoUrl: d.logoUrl ?? '', bannerUrl: d.bannerUrl ?? '', sortOrder: d.sortOrder, active: d.active };
    if (d.id) await db.brand.update({ where: { id: d.id }, data }); else await db.brand.create({ data });
    return {};
  });
}
export async function deleteBrand(id: string) {
  return guard('products.manage', async () => { await db.brand.delete({ where: { id } }); return {}; }); // products keep working (brand set null)
}
export async function saveCategory(input: unknown) {
  return guard('products.manage', async () => {
    const p = taxSchema.safeParse(input);
    if (!p.success) throw new Error(p.error.issues[0].message);
    const d = p.data;
    const data = { name: d.name, slug: await uniqueSlug('category', d.slug || d.name, d.id), imageUrl: d.logoUrl ?? '', sortOrder: d.sortOrder, active: d.active };
    if (d.id) await db.category.update({ where: { id: d.id }, data }); else await db.category.create({ data });
    return {};
  });
}
export async function deleteCategory(id: string) {
  return guard('products.manage', async () => { await db.category.delete({ where: { id } }); return {}; });
}
