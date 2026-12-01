import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';

/**
 * Drizzle schema — nguồn chân lý cho database (§4 PROJECT_DESIGN.md).
 *
 * Bổ sung ở Giai đoạn 3 theo yêu cầu:
 *  - users.is_locked           : khóa/mở khóa tài khoản
 *  - orders.restocked          : tránh hoàn tồn trùng khi hủy đơn
 *  - order_idempotency         : chống gửi yêu cầu đặt hàng trùng lặp
 * Các bổ sung này không làm thay đổi kiến trúc hay API contract đã duyệt.
 */

export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    fullName: text('full_name').notNull(),
    phone: text('phone'),
    role: text('role', { enum: ['customer', 'admin'] })
      .notNull()
      .default('customer'),
    isLocked: integer('is_locked').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    check('users_role_check', sql`${table.role} in ('customer','admin')`),
    check('users_is_locked_check', sql`${table.isLocked} in (0,1)`),
  ],
);

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  createdAt: integer('created_at').notNull(),
});

export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    price: integer('price').notNull(),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    imageKey: text('image_key'),
    isActive: integer('is_active').notNull().default(1),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('products_category_idx').on(table.categoryId),
    index('products_active_created_idx').on(table.isActive, table.createdAt),
    index('products_price_idx').on(table.price),
    check('products_price_check', sql`${table.price} >= 0`),
    check('products_stock_check', sql`${table.stockQuantity} >= 0`),
    check('products_is_active_check', sql`${table.isActive} in (0,1)`),
  ],
);

export const productImages = sqliteTable(
  'product_images',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    imageKey: text('image_key').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('product_images_product_key_unique').on(
      table.productId,
      table.imageKey,
    ),
    index('product_images_product_idx').on(table.productId),
  ],
);

export const cartItems = sqliteTable(
  'cart_items',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull(),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('cart_items_user_product_unique').on(
      table.userId,
      table.productId,
    ),
    index('cart_items_user_idx').on(table.userId),
    check('cart_items_quantity_check', sql`${table.quantity} > 0`),
  ],
);

export const orders = sqliteTable(
  'orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status', {
      enum: ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'],
    })
      .notNull()
      .default('pending'),
    recipientName: text('recipient_name').notNull(),
    recipientPhone: text('recipient_phone').notNull(),
    shippingAddress: text('shipping_address').notNull(),
    note: text('note'),
    totalAmount: integer('total_amount').notNull(),
    restocked: integer('restocked').notNull().default(0),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [
    index('orders_user_created_idx').on(table.userId, table.createdAt),
    index('orders_status_created_idx').on(table.status, table.createdAt),
    check(
      'orders_status_check',
      sql`${table.status} in ('pending','confirmed','shipping','completed','cancelled')`,
    ),
    check('orders_total_check', sql`${table.totalAmount} >= 0`),
    check('orders_restocked_check', sql`${table.restocked} in (0,1)`),
  ],
);

export const orderItems = sqliteTable(
  'order_items',
  {
    id: text('id').primaryKey(),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    unitPrice: integer('unit_price').notNull(),
  },
  (table) => [
    index('order_items_order_idx').on(table.orderId),
    check('order_items_quantity_check', sql`${table.quantity} > 0`),
    check('order_items_price_check', sql`${table.unitPrice} >= 0`),
  ],
);

/** Chống đặt hàng trùng: (user_id, key) là duy nhất. */
export const orderIdempotency = sqliteTable(
  'order_idempotency',
  {
    id: text('id').primaryKey(),
    key: text('key').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    orderId: text('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('order_idempotency_user_key_unique').on(table.userId, table.key),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type ProductRow = typeof products.$inferSelect;
export type ProductImageRow = typeof productImages.$inferSelect;
export type CartItemRow = typeof cartItems.$inferSelect;
export type OrderRow = typeof orders.$inferSelect;
export type OrderItemRow = typeof orderItems.$inferSelect;
