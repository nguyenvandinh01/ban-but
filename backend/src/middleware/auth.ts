import { eq } from 'drizzle-orm';
import type { Context } from 'hono';
import { createMiddleware } from 'hono/factory';
import { createDb } from '../db/client';
import { users } from '../db/schema';
import type { AppEnv, AuthUser } from '../types';
import { fail } from '../utils/response';
import { parseCookie, SESSION_COOKIE, verifyJwt } from '../utils/jwt';

type Loaded = { user?: AuthUser; locked?: boolean };

async function loadUser(c: Context<AppEnv>): Promise<Loaded> {
  const token = parseCookie(c.req.header('Cookie'), SESSION_COOKIE);
  if (!token) return {};

  const payload = await verifyJwt(token, c.env.JWT_SECRET);
  if (!payload) return {};

  const row = await createDb(c.env)
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      role: users.role,
      isLocked: users.isLocked,
    })
    .from(users)
    .where(eq(users.id, payload.sub))
    .get();

  if (!row) return {};
  if (row.isLocked === 1) return { locked: true };

  return {
    user: {
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      role: row.role,
    },
  };
}

/** Bắt buộc đã đăng nhập và tài khoản chưa bị khóa. */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  const { user, locked } = await loadUser(c);
  if (locked) return fail(c, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa', 403);
  if (!user) return fail(c, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục', 401);
  c.set('user', user);
  await next();
});

/** Bắt buộc role = admin. */
export const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const { user, locked } = await loadUser(c);
  if (locked) return fail(c, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khóa', 403);
  if (!user) return fail(c, 'UNAUTHORIZED', 'Vui lòng đăng nhập để tiếp tục', 401);
  if (user.role !== 'admin') {
    return fail(c, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này', 403);
  }
  c.set('user', user);
  await next();
});

/** Chặn request có Origin lạ (bổ sung cho SameSite=Lax). */
export const csrfGuard = createMiddleware<AppEnv>(async (c, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) return next();

  const origin = c.req.header('Origin');
  if (!origin) return next();

  const allowed = (c.env.ALLOWED_ORIGIN ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  if (!allowed.includes(origin)) {
    return fail(c, 'CSRF_REJECTED', 'Origin không được phép', 403);
  }
  await next();
});
