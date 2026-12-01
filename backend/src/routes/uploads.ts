import { Hono } from 'hono';
import { requireAdmin } from '../middleware/auth';
import { uploadProductImage } from '../services/upload.service';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const uploadRoutes = new Hono<AppEnv>();

uploadRoutes.use('*', requireAdmin);

uploadRoutes.post('/', async (c) => {
  const formData = await c.req.formData().catch(() => null);
  const file = formData?.get('file');

  if (!(file instanceof File)) {
    return fail(c, 'INVALID_FILE', 'Thiếu file ảnh (field: file)', 400);
  }

  const result = await uploadProductImage(c.env, file);
  if (!result.ok) return fail(c, result.code, result.message, 400);
  return success(c, { key: result.key, url: result.url }, 'Upload thành công', 201);
});
