import { Hono } from 'hono';
import type { Env } from '../env';
import { fail, success } from '../utils/response';

export const healthRoutes = new Hono<{ Bindings: Env }>();

/**
 * GET /api/v1/health
 * Kiểm tra Worker còn sống và 3 binding D1/KV/R2 có dùng được không.
 * Đây là infrastructure check, không phải nghiệp vụ sản phẩm/đơn hàng.
 */
healthRoutes.get('/', async (c) => {
  const services = { d1: false, kv: false, r2: false };

  try {
    const row = await c.env.D1_DATABASE.prepare('SELECT 1 AS ok').first<{ ok: number }>();
    services.d1 = row?.ok === 1;
  } catch {
    services.d1 = false;
  }

  try {
    await c.env.KV_CACHE.get('health:probe');
    services.kv = true;
  } catch {
    services.kv = false;
  }

  try {
    await c.env.R2_BUCKET.list({ limit: 1 });
    services.r2 = true;
  } catch {
    services.r2 = false;
  }

  const healthy = Object.values(services).every(Boolean);

  if (!healthy) {
    return fail(
      c,
      'SERVICE_UNAVAILABLE',
      'Một hoặc nhiều binding Cloudflare chưa sẵn sàng',
      503,
      services,
    );
  }

  return success(c, { status: 'ok', services, checkedAt: Date.now() });
});
