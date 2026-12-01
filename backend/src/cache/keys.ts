import type { Env } from '../env';
import type { ProductQuery } from '@penstore/shared';

export const TTL = {
  catalog: 300,
  list: 60,
  product: 60,
} as const;

export const CATALOG_VERSION_KEY = 'catalog:version';

export async function getCatalogVersion(env: Env): Promise<number> {
  const raw = await env.KV_CACHE.get(CATALOG_VERSION_KEY);
  const value = Number(raw ?? '0');
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/** Tăng version để làm vô hiệu mọi key danh sách/danh mục cũ (KV không xóa theo prefix). */
export async function bumpCatalogVersion(env: Env): Promise<number> {
  const next = (await getCatalogVersion(env)) + 1;
  await env.KV_CACHE.put(CATALOG_VERSION_KEY, String(next));
  return next;
}

export function categoriesCacheKey(version: number) {
  return `categories:all:v${version}`;
}

export function productsListCacheKey(version: number, q: ProductQuery) {
  const parts = [
    `v${version}`,
    String(q.page ?? 1),
    String(q.limit ?? 12),
    q.category ?? '-',
    q.q ?? '-',
    q.sort ?? 'newest',
    String(q.minPrice ?? '-'),
    String(q.maxPrice ?? '-'),
  ];
  return `products:list:${parts.join(':')}`;
}

export const productCacheKey = (id: string) => `product:${id}`;
export const productSlugCacheKey = (slug: string) => `product:slug:${slug}`;

export async function readCache<T>(env: Env, key: string): Promise<T | null> {
  try {
    const raw = await env.KV_CACHE.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeCache(env: Env, key: string, value: unknown, ttl: number) {
  await env.KV_CACHE.put(key, JSON.stringify(value), { expirationTtl: ttl });
}

/** Gọi sau mọi thay đổi sản phẩm/danh mục/ảnh. */
export async function invalidateCatalog(
  env: Env,
  options: {
    productId?: string;
    productIds?: string[];
    slug?: string;
    oldSlug?: string;
  } = {},
) {
  await bumpCatalogVersion(env);

  const ids = [
    ...(options.productIds ?? []),
    ...(options.productId ? [options.productId] : []),
  ];
  for (const id of new Set(ids)) {
    await env.KV_CACHE.delete(productCacheKey(id));
  }

  if (options.slug) await env.KV_CACHE.delete(productSlugCacheKey(options.slug));
  if (options.oldSlug && options.oldSlug !== options.slug) {
    await env.KV_CACHE.delete(productSlugCacheKey(options.oldSlug));
  }
}
