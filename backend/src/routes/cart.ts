import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import { validateJson, validateParam } from '../middleware/validate';
import {
  cartAddSchema,
  cartUpdateSchema,
  productIdParamSchema,
} from '../schemas';
import * as cartService from '../services/cart.service';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const cartRoutes = new Hono<AppEnv>();

cartRoutes.use('*', requireAuth);

cartRoutes.get('/', async (c) => success(c, await cartService.getCart(c.env, c.get('user').id)));

cartRoutes.post('/items', validateJson(cartAddSchema), async (c) => {
  const { productId, quantity } = c.req.valid('json');
  const result = await cartService.addToCart(
    c.env,
    c.get('user').id,
    productId,
    quantity,
  );
  return result.ok
    ? success(c, result.cart)
    : fail(
        c,
        result.code,
        result.code === 'OUT_OF_STOCK'
          ? 'Số lượng vượt quá tồn kho'
          : result.code === 'PRODUCT_UNAVAILABLE'
            ? 'Sản phẩm hiện không kinh doanh'
            : 'Không tìm thấy sản phẩm',
        result.code === 'NOT_FOUND' ? 404 : 409,
      );
});

cartRoutes.put(
  '/items/:productId',
  validateParam(productIdParamSchema),
  validateJson(cartUpdateSchema),
  async (c) => {
    const result = await cartService.updateCartItem(
      c.env,
      c.get('user').id,
      c.req.valid('param').productId,
      c.req.valid('json').quantity,
    );
    return result.ok
      ? success(c, result.cart)
      : fail(
          c,
          result.code,
          result.code === 'OUT_OF_STOCK' ? 'Số lượng vượt quá tồn kho' : 'Không tìm thấy sản phẩm',
          result.code === 'NOT_FOUND' ? 404 : 409,
        );
  },
);

cartRoutes.delete(
  '/items/:productId',
  validateParam(productIdParamSchema),
  async (c) =>
    success(
      c,
      await cartService.removeCartItem(
        c.env,
        c.get('user').id,
        c.req.valid('param').productId,
      ),
    ),
);

cartRoutes.delete('/', async (c) =>
  success(c, await cartService.clearCart(c.env, c.get('user').id)),
);
