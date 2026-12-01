import { Hono } from 'hono';
import { requireAdmin } from '../middleware/auth';
import {
  validateJson,
  validateParam,
  validateQuery,
} from '../middleware/validate';
import {
  adminOrderQuerySchema,
  adminUserQuerySchema,
  adminUserUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  imageIdParamSchema,
  orderStatusSchema,
  paramIdSchema,
  productCreateSchema,
  productImagesSchema,
  productUpdateSchema,
  stockSchema,
} from '../schemas';
import * as categoryService from '../services/category.service';
import * as orderService from '../services/order.service';
import * as productService from '../services/product.service';
import * as userService from '../services/user.service';
import type { AppEnv } from '../types';
import { fail, success } from '../utils/response';

export const adminRoutes = new Hono<AppEnv>();

adminRoutes.use('*', requireAdmin);

type Ctx = Parameters<typeof fail>[0];

function categoryError(c: Ctx, code: string) {
  const messages: Record<string, string> = {
    NOT_FOUND: 'Không tìm thấy danh mục',
    SLUG_EXISTS: 'Slug đã tồn tại',
    NAME_EXISTS: 'Tên danh mục đã tồn tại',
    CATEGORY_IN_USE: 'Danh mục còn chứa sản phẩm',
  };
  return fail(c, code, messages[code] ?? 'Thao tác thất bại', code === 'NOT_FOUND' ? 404 : 409);
}

function productError(c: Ctx, code: string) {
  const messages: Record<string, string> = {
    NOT_FOUND: 'Không tìm thấy sản phẩm',
    SLUG_EXISTS: 'Slug đã tồn tại',
    CATEGORY_NOT_FOUND: 'Không tìm thấy danh mục',
    TOO_MANY_IMAGES: 'Sản phẩm tối đa 5 ảnh',
  };
  return fail(c, code, messages[code] ?? 'Thao tác thất bại', code === 'NOT_FOUND' ? 404 : 409);
}

function orderError(c: Ctx, code: string) {
  const messages: Record<string, string> = {
    NOT_FOUND: 'Không tìm thấy đơn hàng',
    INVALID_STATUS_TRANSITION: 'Không thể chuyển sang trạng thái này',
    ALREADY_RESTOCKED: 'Đơn hàng đã được hoàn tồn',
  };
  return fail(c, code, messages[code] ?? 'Thao tác thất bại', code === 'NOT_FOUND' ? 404 : 409);
}

/* ------------------------------ Categories ------------------------------ */

adminRoutes.post('/categories', validateJson(categoryCreateSchema), async (c) => {
  const result = await categoryService.createCategory(c.env, c.req.valid('json'));
  return result.ok
    ? success(c, result.category, 'Tạo danh mục thành công', 201)
    : categoryError(c, result.code);
});

adminRoutes.put(
  '/categories/:id',
  validateParam(paramIdSchema),
  validateJson(categoryUpdateSchema),
  async (c) => {
    const result = await categoryService.updateCategory(
      c.env,
      c.req.valid('param').id,
      c.req.valid('json'),
    );
    return result.ok ? success(c, result.category) : categoryError(c, result.code);
  },
);

adminRoutes.delete('/categories/:id', validateParam(paramIdSchema), async (c) => {
  const result = await categoryService.deleteCategory(c.env, c.req.valid('param').id);
  return result.ok ? success(c, result.category) : categoryError(c, result.code);
});

/* ------------------------------- Products ------------------------------- */

adminRoutes.post('/products', validateJson(productCreateSchema), async (c) => {
  const result = await productService.createProduct(c.env, c.req.valid('json'));
  return result.ok
    ? success(c, result.product, 'Tạo sản phẩm thành công', 201)
    : productError(c, result.code);
});

adminRoutes.put(
  '/products/:id',
  validateParam(paramIdSchema),
  validateJson(productUpdateSchema),
  async (c) => {
    const result = await productService.updateProduct(
      c.env,
      c.req.valid('param').id,
      c.req.valid('json'),
    );
    return result.ok ? success(c, result.product) : productError(c, result.code);
  },
);

adminRoutes.delete('/products/:id', validateParam(paramIdSchema), async (c) => {
  const result = await productService.softDeleteProduct(c.env, c.req.valid('param').id);
  return result.ok
    ? success(c, result.product, 'Đã ngừng kinh doanh sản phẩm')
    : productError(c, result.code);
});

adminRoutes.patch(
  '/products/:id/stock',
  validateParam(paramIdSchema),
  validateJson(stockSchema),
  async (c) => {
    const result = await productService.updateProduct(c.env, c.req.valid('param').id, {
      stockQuantity: c.req.valid('json').stockQuantity,
    });
    return result.ok ? success(c, result.product) : productError(c, result.code);
  },
);

adminRoutes.post(
  '/products/:id/images',
  validateParam(paramIdSchema),
  validateJson(productImagesSchema),
  async (c) => {
    const product = await productService.attachImages(
      c.env,
      c.req.valid('param').id,
      c.req.valid('json').imageKeys,
    );
    return product
      ? success(c, product, 'Gắn ảnh thành công')
      : productError(c, 'NOT_FOUND');
  },
);

adminRoutes.delete(
  '/products/:id/images/:imageId',
  validateParam(imageIdParamSchema),
  async (c) => {
    const { id, imageId } = c.req.valid('param');
    const product = await productService.deleteImage(c.env, id, imageId);
    return product
      ? success(c, product, 'Xóa ảnh thành công')
      : productError(c, 'NOT_FOUND');
  },
);

/* -------------------------------- Orders -------------------------------- */

adminRoutes.get('/orders', validateQuery(adminOrderQuerySchema), async (c) => {
  const { page, limit, status } = c.req.valid('query');
  return success(c, await orderService.listAllOrders(c.env, page, limit, status));
});

adminRoutes.get('/orders/:id', validateParam(paramIdSchema), async (c) => {
  const order = await orderService.getAnyOrder(c.env, c.req.valid('param').id);
  return order ? success(c, order) : orderError(c, 'NOT_FOUND');
});

adminRoutes.patch(
  '/orders/:id/status',
  validateParam(paramIdSchema),
  validateJson(orderStatusSchema),
  async (c) => {
    const result = await orderService.updateOrderStatus(
      c.env,
      c.req.valid('param').id,
      c.req.valid('json').status,
    );
    return result.ok ? success(c, result.order) : orderError(c, result.code);
  },
);

adminRoutes.post(
  '/orders/:id/restock',
  validateParam(paramIdSchema),
  async (c) => {
    const result = await orderService.restockCancelledOrder(
      c.env,
      c.req.valid('param').id,
    );
    return result.ok ? success(c, result.order) : orderError(c, result.code);
  },
);

/* --------------------------------- Users -------------------------------- */

adminRoutes.get('/users', validateQuery(adminUserQuerySchema), async (c) => {
  const { page, limit } = c.req.valid('query');
  return success(c, await userService.listUsers(c.env, page, limit));
});

adminRoutes.patch(
  '/users/:id',
  validateParam(paramIdSchema),
  validateJson(adminUserUpdateSchema),
  async (c) => {
    const result = await userService.updateUser(
      c.env,
      c.req.valid('param').id,
      c.req.valid('json'),
    );
    return result.ok
      ? success(c, result.user)
      : fail(c, result.code, 'Không tìm thấy người dùng', 404);
  },
);

adminRoutes.patch('/users/:id/lock', validateParam(paramIdSchema), async (c) => {
  const result = await userService.lockUser(
    c.env,
    c.req.valid('param').id,
    c.get('user').id,
  );
  return result.ok
    ? success(c, result.user, 'Đã khóa tài khoản')
    : fail(
        c,
        result.code,
        result.code === 'CANNOT_LOCK_SELF' ? 'Không thể khóa chính mình' : 'Không tìm thấy người dùng',
        result.code === 'CANNOT_LOCK_SELF' ? 409 : 404,
      );
});

adminRoutes.patch('/users/:id/unlock', validateParam(paramIdSchema), async (c) => {
  const result = await userService.unlockUser(
    c.env,
    c.req.valid('param').id,
    c.get('user').id,
  );
  return result.ok
    ? success(c, result.user, 'Đã mở khóa tài khoản')
    : fail(c, result.code, 'Không tìm thấy người dùng', 404);
});
