import { and, desc, eq } from 'drizzle-orm';
import { createDb } from '../db/client';
import { categories, products, type CategoryRow } from '../db/schema';
import type { Env } from '../env';
import { toCategoryDTO } from '../utils/mappers';
import { invalidateCatalog, readCache, writeCache, categoriesCacheKey, getCatalogVersion, TTL } from '../cache/keys';
import type { CategoryDTO } from '@penstore/shared';

type CategoryInput = {
  name: string;
  slug: string;
  description?: string | null;
};

async function listFromDb(env: Env): Promise<CategoryDTO[]> {
  const db = createDb(env);
  const rows = await db.select().from(categories).orderBy(desc(categories.createdAt));
  const result: CategoryDTO[] = [];

  for (const row of rows) {
    const countRows = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.categoryId, row.id), eq(products.isActive, 1)));
    result.push(toCategoryDTO(row, countRows.length));
  }
  return result;
}

export async function listCategories(env: Env): Promise<CategoryDTO[]> {
  const key = categoriesCacheKey(await getCatalogVersion(env));
  const cached = await readCache<CategoryDTO[]>(env, key);
  if (cached) return cached;

  const data = await listFromDb(env);
  await writeCache(env, key, data, TTL.catalog);
  return data;
}

export async function getCategoryBySlug(env: Env, slug: string) {
  const row = await createDb(env)
    .select()
    .from(categories)
    .where(eq(categories.slug, slug))
    .get();
  return row ? toCategoryDTO(row) : null;
}

async function findDuplicate(env: Env, input: CategoryInput, excludeId?: string) {
  const db = createDb(env);
  const rows = await db.select().from(categories);
  return rows.find(
    (row) =>
      row.id !== excludeId &&
      (row.slug === input.slug || row.name.toLowerCase() === input.name.toLowerCase()),
  );
}

export type CategoryResult =
  | { ok: true; category: CategoryDTO }
  | { ok: false; code: 'SLUG_EXISTS' | 'NAME_EXISTS' | 'NOT_FOUND' | 'CATEGORY_IN_USE' };

export async function createCategory(
  env: Env,
  input: CategoryInput,
): Promise<CategoryResult> {
  if (await findDuplicate(env, input)) {
    return { ok: false, code: 'SLUG_EXISTS' };
  }

  const row: CategoryRow = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    slug: input.slug,
    description: input.description ?? null,
    createdAt: Date.now(),
  };
  await createDb(env).insert(categories).values(row);
  await invalidateCatalog(env);
  return { ok: true, category: toCategoryDTO(row, 0) };
}

export async function updateCategory(
  env: Env,
  id: string,
  input: Partial<CategoryInput>,
): Promise<CategoryResult> {
  const db = createDb(env);
  const current = await db.select().from(categories).where(eq(categories.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };

  const merged: CategoryInput = {
    name: input.name ?? current.name,
    slug: input.slug ?? current.slug,
    description: input.description !== undefined ? input.description : current.description,
  };
  const duplicate = await findDuplicate(env, merged, id);
  if (duplicate) {
    return {
      ok: false,
      code: duplicate.slug === merged.slug ? 'SLUG_EXISTS' : 'NAME_EXISTS',
    };
  }

  await db
    .update(categories)
    .set({
      name: merged.name,
      slug: merged.slug,
      description: merged.description ?? null,
    })
    .where(eq(categories.id, id));

  await invalidateCatalog(env);
  return { ok: true, category: toCategoryDTO({ ...current, ...merged }) };
}

export async function deleteCategory(env: Env, id: string): Promise<CategoryResult> {
  const db = createDb(env);
  const current = await db.select().from(categories).where(eq(categories.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };

  const inUse = await db
    .select({ id: products.id })
    .from(products)
    .where(eq(products.categoryId, id));
  if (inUse.length > 0) return { ok: false, code: 'CATEGORY_IN_USE' };

  await db.delete(categories).where(eq(categories.id, id));
  await invalidateCatalog(env);
  return { ok: true, category: toCategoryDTO(current, 0) };
}
