import { Hono } from 'hono';
import { requireAuth } from '../middleware/auth';
import { validateJson, validateQuery } from '../middleware/validate';
import { adminOrderQuerySchema, idempotencySchema, orderCreateSchema } from '../schemas';
import * as orderService from '../services/order.service';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const orderRoutes = new Hono<AppEnv>();

orderRoutes.use('*', requireAuth);

function orderError(c: Parameters<typeof fail>[0], code: string) {
  const messages: Record<string, string> = {
    CART_EMPTY: 'Giỏ hàng đang trống',
    OUT_OF_STOCK: 'Số lượng vượt quá tồn kho',
    PRODUCT_UNAVAILABLE: 'Sản phẩm hiện không kinh doanh',
    NOT_FOUND: 'Không tìm thấy đơn hàng',
    INVALID_STATUS_TRANSITION: 'Không thể chuyển sang trạng thái này',
    ALREADY_RESTOCKED: 'Đơn hàng đã được hoàn tồn',
  };
  const status = code === 'NOT_FOUND' ? 404 : code === 'CART_EMPTY' ? 400 : 409;
  return fail(c, code, messages[code] ?? 'Đặt hàng thất bại', status);
}

orderRoutes.post('/', validateJson(orderCreateSchema), async (c) => {
  const key = idempotencySchema.safeParse(c.req.header('Idempotency-Key'));
  if (!key.success) {
    return fail(
      c,
      'VALIDATION_ERROR',
      'Thiếu hoặc không hợp lệ header Idempotency-Key (tối thiểu 8 ký tự)',
      400,
    );
  }

  const result = await orderService.createOrder(
    c.env,
    c.get('user').id,
    c.req.valid('json'),
    key.data,
  );
  if (!result.ok) return orderError(c, result.code);
  return success(
    c,
    result.order,
    result.replay ? 'Đơn hàng đã tồn tại (idempotent replay)' : 'Đặt hàng thành công',
    result.replay ? 200 : 201,
  );
});

orderRoutes.get('/', validateQuery(adminOrderQuerySchema), async (c) => {
  const { page, limit, status } = c.req.valid('query');
  return success(c, await orderService.listMyOrders(c.env, c.get('user').id, page, limit, status));
});

/** Alias rõ nghĩa cho "lịch sử mua hàng" — cùng dữ liệu với GET /orders. */
orderRoutes.get('/history', validateQuery(adminOrderQuerySchema), async (c) => {
  const { page, limit, status } = c.req.valid('query');
  return success(c, await orderService.listMyOrders(c.env, c.get('user').id, page, limit, status));
});

orderRoutes.get('/:id', async (c) => {
  const order = await orderService.getMyOrder(c.env, c.get('user').id, c.req.param('id'));
  if (!order) return fail(c, 'NOT_FOUND', 'Không tìm thấy đơn hàng', 404);
  return success(c, order);
});

orderRoutes.post('/:id/cancel', async (c) => {
  const result = await orderService.cancelOrder(
    c.env,
    c.req.param('id'),
    c.get('user').id,
  );
  if (!result.ok) return orderError(c, result.code);
  return success(c, result.order, 'Đã hủy đơn hàng và hoàn tồn');
});
