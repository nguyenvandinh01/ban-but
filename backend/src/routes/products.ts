import { Hono } from 'hono';
import { validateQuery } from '../middleware/validate';
import {
  getProductBySlugCached,
  listProducts,
} from '../services/product.service';
import { productQuerySchema } from '../schemas';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const productRoutes = new Hono<AppEnv>();

productRoutes.get('/', validateQuery(productQuerySchema), async (c) => {
  const data = await listProducts(c.env, c.req.valid('query'));
  return success(c, data);
});

productRoutes.get('/:slug', async (c) => {
  const product = await getProductBySlugCached(c.env, c.req.param('slug'));
  if (!product) return fail(c, 'NOT_FOUND', 'Không tìm thấy sản phẩm', 404);
  return success(c, product);
});
