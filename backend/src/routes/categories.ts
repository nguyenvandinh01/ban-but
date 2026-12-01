import { Hono } from 'hono';
import {
  getCategoryBySlug,
  listCategories,
} from '../services/category.service';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const categoryRoutes = new Hono<AppEnv>();

categoryRoutes.get('/', async (c) => success(c, await listCategories(c.env)));

categoryRoutes.get('/:slug', async (c) => {
  const category = await getCategoryBySlug(c.env, c.req.param('slug'));
  if (!category) return fail(c, 'NOT_FOUND', 'Không tìm thấy danh mục', 404);
  return success(c, category);
});
