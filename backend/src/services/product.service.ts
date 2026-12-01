import { and, asc, desc, eq, gte, like, lte, or } from 'drizzle-orm';
import type { Paginated, ProductDTO, ProductQuery } from '@penstore/shared';
import {
  getCatalogVersion,
  invalidateCatalog,
  productCacheKey,
  productSlugCacheKey,
  productsListCacheKey,
  readCache,
  TTL,
  writeCache,
} from '../cache/keys';
import { createDb } from '../db/client';
import { categories, productImages, products, type ProductRow } from '../db/schema';
import type { Env } from '../env';
import { buildImageUrl } from '../utils/image';
import { toProductDTO } from '../utils/mappers';

export type ProductDetailDTO = ProductDTO & {
  images: { id: string; url: string; sortOrder: number }[];
};

type ProductInput = {
  categoryId: string;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  stockQuantity: number;
  isActive: boolean;
};

async function listFromDb(env: Env, query: ProductQuery): Promise<Paginated<ProductDTO>> {
  const db = createDb(env);
  const conditions = [eq(products.isActive, 1)];

  if (query.category) {
    const category = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, query.category))
      .get();
    if (!category) {
      return {
        items: [],
        meta: {
          page: query.page ?? 1,
          limit: query.limit ?? 12,
          total: 0,
          totalPages: 0,
        },
      };
    }
    conditions.push(eq(products.categoryId, category.id));
  }

  if (query.q) {
    const pattern = `%${query.q}%`;
    conditions.push(
      or(like(products.name, pattern), like(products.description, pattern))!,
    );
  }
  if (query.minPrice !== undefined) conditions.push(gte(products.price, query.minPrice));
  if (query.maxPrice !== undefined) conditions.push(lte(products.price, query.maxPrice));

  const where = and(...conditions);
  const page = query.page ?? 1;
  const limit = query.limit ?? 12;

  const countRows = await db.select({ id: products.id }).from(products).where(where);
  const orderBy =
    query.sort === 'price_asc'
      ? asc(products.price)
      : query.sort === 'price_desc'
        ? desc(products.price)
        : query.sort === 'name'
          ? asc(products.name)
          : desc(products.createdAt);

  const rows = await db
    .select()
    .from(products)
    .where(where)
    .orderBy(orderBy)
    .limit(limit)
    .offset((page - 1) * limit);

  return {
    items: rows.map((row) => toProductDTO(env, row)),
    meta: {
      page,
      limit,
      total: countRows.length,
      totalPages: Math.ceil(countRows.length / limit),
    },
  };
}

export async function listProducts(
  env: Env,
  query: ProductQuery,
): Promise<Paginated<ProductDTO>> {
  const key = productsListCacheKey(await getCatalogVersion(env), query);
  const cached = await readCache<Paginated<ProductDTO>>(env, key);
  if (cached) return cached;

  const data = await listFromDb(env, query);
  await writeCache(env, key, data, TTL.list);
  return data;
}

async function loadDetail(env: Env, id: string): Promise<ProductDetailDTO | null> {
  const db = createDb(env);
  const row = await db.select().from(products).where(eq(products.id, id)).get();
  if (!row) return null;

  const images = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, id))
    .orderBy(asc(productImages.sortOrder));

  return {
    ...toProductDTO(env, row),
    images: images.map((image) => ({
      id: image.id,
      url: buildImageUrl(env, image.imageKey)!,
      sortOrder: image.sortOrder,
    })),
  };
}

export async function getProductByIdCached(
  env: Env,
  id: string,
): Promise<ProductDetailDTO | null> {
  const key = productCacheKey(id);
  const cached = await readCache<ProductDetailDTO | null>(env, key);
  if (cached !== null) return cached;

  const detail = await loadDetail(env, id);
  await writeCache(env, key, detail, TTL.product);
  return detail;
}

export async function getProductBySlugCached(
  env: Env,
  slug: string,
): Promise<ProductDetailDTO | null> {
  const key = productSlugCacheKey(slug);
  let id = await readCache<string>(env, key);
  if (!id) {
    const row = await createDb(env)
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isActive, 1)))
      .get();
    if (!row) return null;
    id = row.id;
    await writeCache(env, key, id, TTL.catalog);
  }
  return getProductByIdCached(env, id);
}

export type ProductResult =
  | { ok: true; product: ProductDTO }
  | {
      ok: false;
      code: 'SLUG_EXISTS' | 'CATEGORY_NOT_FOUND' | 'NOT_FOUND' | 'TOO_MANY_IMAGES';
    };

async function findDuplicateSlug(env: Env, slug: string, excludeId?: string) {
  const rows = await createDb(env)
    .select({ id: products.id, slug: products.slug })
    .from(products);
  return rows.find((row) => row.slug === slug && row.id !== excludeId);
}

async function categoryExists(env: Env, id: string) {
  const row = await createDb(env)
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, id))
    .get();
  return Boolean(row);
}

export async function createProduct(
  env: Env,
  input: ProductInput,
): Promise<ProductResult> {
  if (!(await categoryExists(env, input.categoryId))) {
    return { ok: false, code: 'CATEGORY_NOT_FOUND' };
  }
  if (await findDuplicateSlug(env, input.slug)) return { ok: false, code: 'SLUG_EXISTS' };

  const now = Date.now();
  const row: ProductRow = {
    id: crypto.randomUUID(),
    categoryId: input.categoryId,
    name: input.name.trim(),
    slug: input.slug,
    description: input.description ?? null,
    price: input.price,
    stockQuantity: input.stockQuantity,
    imageKey: null,
    isActive: input.isActive ? 1 : 0,
    createdAt: now,
    updatedAt: now,
  };
  await createDb(env).insert(products).values(row);
  await invalidateCatalog(env, { productId: row.id, slug: row.slug });
  return { ok: true, product: toProductDTO(env, row) };
}

export async function updateProduct(
  env: Env,
  id: string,
  input: Partial<ProductInput>,
): Promise<ProductResult> {
  const db = createDb(env);
  const current = await db.select().from(products).where(eq(products.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };

  if (input.categoryId && !(await categoryExists(env, input.categoryId))) {
    return { ok: false, code: 'CATEGORY_NOT_FOUND' };
  }
  const nextSlug = input.slug ?? current.slug;
  if (await findDuplicateSlug(env, nextSlug, id)) return { ok: false, code: 'SLUG_EXISTS' };

  await db
    .update(products)
    .set({
      categoryId: input.categoryId ?? current.categoryId,
      name: input.name?.trim() ?? current.name,
      slug: nextSlug,
      description:
        input.description !== undefined ? input.description : current.description,
      price: input.price ?? current.price,
      stockQuantity: input.stockQuantity ?? current.stockQuantity,
      isActive:
        input.isActive === undefined
          ? current.isActive
          : input.isActive
            ? 1
            : 0,
      updatedAt: Date.now(),
    })
    .where(eq(products.id, id));

  const updated = await db.select().from(products).where(eq(products.id, id)).get();
  await invalidateCatalog(env, {
    productId: id,
    slug: nextSlug,
    oldSlug: current.slug,
  });
  return { ok: true, product: toProductDTO(env, updated!) };
}

/** Xóa mềm: is_active = 0 (giữ lịch sử đơn hàng). */
export async function softDeleteProduct(env: Env, id: string): Promise<ProductResult> {
  return updateProduct(env, id, { isActive: false });
}

export async function attachImages(
  env: Env,
  productId: string,
  imageKeys: string[],
): Promise<ProductDetailDTO | null> {
  const db = createDb(env);
  const product = await db.select().from(products).where(eq(products.id, productId)).get();
  if (!product) return null;

  const existing = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, productId));
  if (existing.length + imageKeys.length > 5) return null;

  let nextOrder = existing.length;
  const now = Date.now();
  for (const key of imageKeys) {
    if (existing.some((image) => image.imageKey === key)) continue;
    await db.insert(productImages).values({
      id: crypto.randomUUID(),
      productId,
      imageKey: key,
      sortOrder: nextOrder,
      createdAt: now,
    });
    nextOrder += 1;
  }

  if (!product.imageKey) {
    const first = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.sortOrder))
      .get();
    if (first) {
      await db
        .update(products)
        .set({ imageKey: first.imageKey, updatedAt: Date.now() })
        .where(eq(products.id, productId));
    }
  }

  await invalidateCatalog(env, { productId, slug: product.slug });
  return getProductByIdCached(env, productId);
}

export async function deleteImage(
  env: Env,
  productId: string,
  imageId: string,
): Promise<ProductDetailDTO | null> {
  const db = createDb(env);
  const product = await db.select().from(products).where(eq(products.id, productId)).get();
  const image = await db
    .select()
    .from(productImages)
    .where(and(eq(productImages.id, imageId), eq(productImages.productId, productId)))
    .get();
  if (!product || !image) return null;

  await db.delete(productImages).where(eq(productImages.id, imageId));
  await env.R2_BUCKET.delete(image.imageKey);

  if (product.imageKey === image.imageKey) {
    const next = await db
      .select()
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .orderBy(asc(productImages.sortOrder))
      .get();
    await db
      .update(products)
      .set({ imageKey: next?.imageKey ?? null, updatedAt: Date.now() })
      .where(eq(products.id, productId));
  }

  await invalidateCatalog(env, { productId, slug: product.slug });
  return getProductByIdCached(env, productId);
}
