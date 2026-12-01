import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import { validateJson } from '../middleware/validate';
import { updateProfileSchema } from '../schemas';
import { updateProfile } from '../services/auth.service';
import type { AppEnv } from '../types';
import { success } from '../utils/response';

export const userRoutes = new Hono<AppEnv>();

userRoutes.use('*', requireAuth);

userRoutes.patch('/me', validateJson(updateProfileSchema), async (c) => {
  const user = await updateProfile(c.env, c.get('user').id, c.req.valid('json'));
  return success(c, user, 'Cập nhật thông tin thành công');
});
