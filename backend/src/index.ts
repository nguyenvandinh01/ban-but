import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import { logger } from 'hono/logger';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { ZodError } from 'zod';
import { csrfGuard } from './middleware/auth';
import { adminRoutes } from './routes/admin';
import { authRoutes } from './routes/auth';
import { cartRoutes } from './routes/cart';
import { categoryRoutes } from './routes/categories';
import { healthRoutes } from './routes/health';
import { orderRoutes } from './routes/orders';
import { productRoutes } from './routes/products';
import { uploadRoutes } from './routes/uploads';
import { userRoutes } from './routes/users';
import type { AppEnv } from './types';
import { fail, success } from './utils/response';

const app = new Hono<AppEnv>();

app.use('*', logger());
app.use('/api/*', csrfGuard);
app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      const allowed = (c.env.ALLOWED_ORIGIN ?? '')
        .split(',')
        .map((item: string) => item.trim())
        .filter(Boolean);
      return origin && allowed.includes(origin) ? origin : (allowed[0] ?? '');
    },
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
    exposeHeaders: ['Set-Cookie'],
    maxAge: 86400,
  }),
);

app.get('/', (c) =>
  success(c, {
    name: 'PenStore API',
    version: '1.0.0',
    health: '/api/v1/health',
  }),
);

/**
 * Phục vụ ảnh R2 cho local dev (LOCAL_IMAGE_BASE_URL = http://localhost:8787/images).
 * Production dùng custom domain của bucket nên route này chỉ là tiện ích local,
 * vẫn đọc object thật từ R2 — không phải dữ liệu giả.
 */
app.get('/images/*', async (c) => {
  const key = c.req.path.replace(/^\/images\//, '');
  if (!key.startsWith('products/')) return c.notFound();

  const object = await c.env.R2_BUCKET.get(key);
  if (!object) return c.notFound();

  return new Response(object.body, {
    headers: {
      'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
      'Cache-Control': 'public, max-age=86400',
    },
  });
});

app.route('/api/v1/health', healthRoutes);
app.route('/api/v1/auth', authRoutes);
app.route('/api/v1/users', userRoutes);
app.route('/api/v1/products', productRoutes);
app.route('/api/v1/categories', categoryRoutes);
app.route('/api/v1/cart', cartRoutes);
app.route('/api/v1/orders', orderRoutes);
app.route('/api/v1/admin/uploads', uploadRoutes);
app.route('/api/v1/admin', adminRoutes);

app.notFound((c) => fail(c, 'NOT_FOUND', 'Endpoint không tồn tại', 404));

app.onError((err, c) => {
  console.error('[penstore-api]', err);

  if (err instanceof ZodError) {
    return fail(c, 'VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', 400, err.issues);
  }

  if (err instanceof HTTPException) {
    return fail(
      c,
      err.name === 'HTTPException' ? 'HTTP_ERROR' : err.name,
      err.message || 'Yêu cầu không hợp lệ',
      err.status as ContentfulStatusCode,
    );
  }

  return fail(c, 'INTERNAL_ERROR', 'Lỗi máy chủ nội bộ', 500);
});

export default app;
