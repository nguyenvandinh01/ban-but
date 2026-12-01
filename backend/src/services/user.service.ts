import { and, desc, eq, ne } from 'drizzle-orm';
import type { Paginated, UserDTO } from '@penstore/shared';
import { createDb } from '../db/client';
import { users } from '../db/schema';
import type { Env } from '../env';
import { toUserDTO } from '../utils/mappers';

type UserPatch = {
  fullName?: string;
  phone?: string | null;
  role?: 'customer' | 'admin';
};

export type UserResult =
  | { ok: true; user: UserDTO }
  | { ok: false; code: 'NOT_FOUND' | 'CANNOT_LOCK_SELF' };

export async function listUsers(
  env: Env,
  page: number,
  limit: number,
): Promise<Paginated<UserDTO & { isLocked: boolean; createdAt: number }>> {
  const db = createDb(env);
  const countRows = await db.select({ id: users.id }).from(users);
  const rows = await db
    .select()
    .from(users)
    .orderBy(desc(users.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  return {
    items: rows.map((row) => ({
      ...toUserDTO(row),
      isLocked: row.isLocked === 1,
      createdAt: row.createdAt,
    })),
    meta: {
      page,
      limit,
      total: countRows.length,
      totalPages: Math.ceil(countRows.length / limit),
    },
  };
}

export async function getUser(env: Env, id: string): Promise<UserDTO | null> {
  const row = await createDb(env).select().from(users).where(eq(users.id, id)).get();
  return row ? toUserDTO(row) : null;
}

export async function updateUser(
  env: Env,
  id: string,
  patch: UserPatch,
): Promise<UserResult> {
  const db = createDb(env);
  const current = await db.select().from(users).where(eq(users.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };

  const values: Partial<typeof users.$inferInsert> = { updatedAt: Date.now() };
  if (patch.fullName !== undefined) values.fullName = patch.fullName.trim();
  if (patch.phone !== undefined) values.phone = patch.phone;
  if (patch.role !== undefined) values.role = patch.role;

  await db.update(users).set(values).where(eq(users.id, id));
  const updated = await db.select().from(users).where(eq(users.id, id)).get();
  return updated ? { ok: true, user: toUserDTO(updated) } : { ok: false, code: 'NOT_FOUND' };
}

async function setLocked(
  env: Env,
  id: string,
  actorId: string,
  locked: boolean,
): Promise<UserResult> {
  if (id === actorId && locked) return { ok: false, code: 'CANNOT_LOCK_SELF' };

  const db = createDb(env);
  const current = await db.select().from(users).where(eq(users.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };

  await db
    .update(users)
    .set({ isLocked: locked ? 1 : 0, updatedAt: Date.now() })
    .where(and(eq(users.id, id), ne(users.id, actorId)));

  const updated = await db.select().from(users).where(eq(users.id, id)).get();
  return updated ? { ok: true, user: toUserDTO(updated) } : { ok: false, code: 'NOT_FOUND' };
}

export const lockUser = (env: Env, id: string, actorId: string) =>
  setLocked(env, id, actorId, true);

export const unlockUser = (env: Env, id: string, actorId: string) =>
  setLocked(env, id, actorId, false);
