import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import { validateJson } from '../middleware/validate';
import { loginSchema, registerSchema } from '../schemas';
import * as authService from '../services/auth.service';
import { getUser } from '../services/user.service';
import type { AppEnv } from '../types';
import { clearSessionCookie, setSessionCookie } from '../utils/cookie';
import { fail, success } from '../utils/response';

export const authRoutes = new Hono<AppEnv>();

function authError(c: Parameters<typeof fail>[0], code: string) {
  switch (code) {
    case 'EMAIL_EXISTS':
      return fail(c, code, 'Email đã được đăng ký', 409);
    case 'INVALID_CREDENTIALS':
      return fail(c, code, 'Email hoặc mật khẩu không đúng', 401);
    case 'ACCOUNT_LOCKED':
      return fail(c, code, 'Tài khoản đã bị khóa', 403);
    case 'TOO_MANY_ATTEMPTS':
      return fail(c, code, 'Thử lại sau 15 phút', 429);
    default:
      return fail(c, 'AUTH_ERROR', 'Xác thực thất bại', 400);
  }
}

authRoutes.post('/register', validateJson(registerSchema), async (c) => {
  const result = await authService.register(c.env, c.req.valid('json'));
  if (!result.ok) return authError(c, result.code);
  setSessionCookie(c, result.token);
  return success(c, result.user, 'Đăng ký thành công', 201);
});

authRoutes.post('/login', validateJson(loginSchema), async (c) => {
  const body = c.req.valid('json');
  const ip =
    c.req.header('CF-Connecting-IP') ??
    c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() ??
    'unknown';
  const result = await authService.login(c.env, body, ip);
  if (!result.ok) return authError(c, result.code);
  setSessionCookie(c, result.token);
  return success(c, result.user, 'Đăng nhập thành công');
});

authRoutes.post('/logout', (c) => {
  clearSessionCookie(c);
  return success(c, {}, 'Đăng xuất thành công');
});

authRoutes.get('/me', requireAuth, async (c) => {
  const user = await getUser(c.env, c.get('user').id);
  if (!user) return fail(c, 'UNAUTHORIZED', 'Không tìm thấy tài khoản', 401);
  return success(c, user);
});
