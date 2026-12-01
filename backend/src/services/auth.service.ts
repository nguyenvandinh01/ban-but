import { eq } from 'drizzle-orm';
import type { UserDTO } from '@penstore/shared';
import { createDb } from '../db/client';
import { users, type UserRow } from '../db/schema';
import type { Env } from '../env';
import { signJwt } from '../utils/jwt';
import { toUserDTO } from '../utils/mappers';
import { hashPassword, verifyPassword } from '../utils/password';

export type AuthErrorCode =
  | 'EMAIL_EXISTS'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_LOCKED'
  | 'TOO_MANY_ATTEMPTS';

export type AuthResult =
  | { ok: true; user: UserDTO; token: string }
  | { ok: false; code: AuthErrorCode };

type RegisterInput = {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
};

type LoginInput = { email: string; password: string };

async function findByEmail(env: Env, email: string) {
  return createDb(env)
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase().trim()))
    .get();
}

async function issueSession(env: Env, row: UserRow) {
  const token = await signJwt(
    { sub: row.id, email: row.email, role: row.role },
    env.JWT_SECRET,
  );
  return { user: toUserDTO(row), token };
}

export async function register(env: Env, input: RegisterInput): Promise<AuthResult> {
  const db = createDb(env);
  const email = input.email.toLowerCase().trim();

  if (await findByEmail(env, email)) return { ok: false, code: 'EMAIL_EXISTS' };

  const id = crypto.randomUUID();
  const now = Date.now();
  await db.insert(users).values({
    id,
    email,
    passwordHash: await hashPassword(input.password),
    fullName: input.fullName.trim(),
    phone: input.phone ?? null,
    role: 'customer',
    isLocked: 0,
    createdAt: now,
    updatedAt: now,
  });

  const row = await db.select().from(users).where(eq(users.id, id)).get();
  if (!row) return { ok: false, code: 'INVALID_CREDENTIALS' };
  return { ok: true, ...(await issueSession(env, row)) };
}

async function rateLimitKey(ip: string) {
  return `login:fail:${ip}`;
}

export async function login(
  env: Env,
  input: LoginInput,
  ip: string,
): Promise<AuthResult> {
  const key = await rateLimitKey(ip || 'unknown');
  const raw = await env.KV_CACHE.get(key);
  const failures = raw ? Number(raw) || 0 : 0;
  if (failures >= 5) return { ok: false, code: 'TOO_MANY_ATTEMPTS' };

  const row = await findByEmail(env, input.email);
  const passwordOk = row
    ? await verifyPassword(input.password, row.passwordHash)
    : await verifyPassword(input.password, await hashPassword('dummy-password'));

  // Luôn trả cùng một lỗi để tránh user enumeration.
  if (!row || !passwordOk) {
    await env.KV_CACHE.put(key, String(failures + 1), { expirationTtl: 900 });
    return { ok: false, code: 'INVALID_CREDENTIALS' };
  }

  if (row.isLocked === 1) return { ok: false, code: 'ACCOUNT_LOCKED' };

  await env.KV_CACHE.delete(key);
  return { ok: true, ...(await issueSession(env, row)) };
}

export async function updateProfile(
  env: Env,
  userId: string,
  input: { fullName?: string; phone?: string | null },
): Promise<UserDTO | null> {
  const db = createDb(env);
  const patch: Partial<typeof users.$inferInsert> = { updatedAt: Date.now() };
  if (input.fullName !== undefined) patch.fullName = input.fullName.trim();
  if (input.phone !== undefined) patch.phone = input.phone;

  await db.update(users).set(patch).where(eq(users.id, userId));
  const row = await db.select().from(users).where(eq(users.id, userId)).get();
  return row ? toUserDTO(row) : null;
}
