import { and, desc, eq, sql } from 'drizzle-orm';
import type {
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  Paginated,
} from '@penstore/shared';
import { invalidateCatalog } from '../cache/keys';
import { createDb } from '../db/client';
import {
  cartItems,
  orderIdempotency,
  orderItems,
  orders,
  products,
} from '../db/schema';
import type { Env } from '../env';
import { toOrderDTO } from '../utils/mappers';

export type OrderDetail = OrderDTO & { items: OrderItemDTO[] };

type OrderInput = {
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  note?: string | null;
};

export type OrderResult =
  | { ok: true; order: OrderDetail; replay?: boolean }
  | {
      ok: false;
      code:
        | 'CART_EMPTY'
        | 'OUT_OF_STOCK'
        | 'PRODUCT_UNAVAILABLE'
        | 'NOT_FOUND'
        | 'INVALID_STATUS_TRANSITION'
        | 'ALREADY_RESTOCKED';
    };

async function loadOrder(
  env: Env,
  id: string,
  userId?: string,
): Promise<OrderDetail | null> {
  const db = createDb(env);
  const conditions = [eq(orders.id, id)];
  if (userId) conditions.push(eq(orders.userId, userId));

  const row = await db.select().from(orders).where(and(...conditions)).get();
  if (!row) return null;

  const itemRows = await db
    .select({
      productId: orderItems.productId,
      productName: products.name,
      quantity: orderItems.quantity,
      unitPrice: orderItems.unitPrice,
    })
    .from(orderItems)
    .innerJoin(products, eq(orderItems.productId, products.id))
    .where(eq(orderItems.orderId, id));

  return {
    ...toOrderDTO(row),
    items: itemRows.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    })),
  };
}

/** Tạo đơn + trừ tồn + xóa giỏ + ghi idempotency trong MỘT D1 batch. */
export async function createOrder(
  env: Env,
  userId: string,
  input: OrderInput,
  idempotencyKey: string,
): Promise<OrderResult> {
  const db = createDb(env);

  const duplicated = await db
    .select({ orderId: orderIdempotency.orderId })
    .from(orderIdempotency)
    .where(
      and(
        eq(orderIdempotency.userId, userId),
        eq(orderIdempotency.key, idempotencyKey),
      ),
    )
    .get();

  if (duplicated) {
    const existing = await loadOrder(env, duplicated.orderId, userId);
    return existing
      ? { ok: true, order: existing, replay: true }
      : { ok: false, code: 'NOT_FOUND' };
  }

  const cartRows = await db
    .select({
      productId: products.id,
      price: products.price,
      quantity: cartItems.quantity,
      stockQuantity: products.stockQuantity,
      isActive: products.isActive,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.userId, userId));

  if (cartRows.length === 0) return { ok: false, code: 'CART_EMPTY' };

  for (const row of cartRows) {
    if (row.isActive !== 1) return { ok: false, code: 'PRODUCT_UNAVAILABLE' };
    if (row.quantity > row.stockQuantity) return { ok: false, code: 'OUT_OF_STOCK' };
  }

  const totalAmount = cartRows.reduce(
    (sum, row) => sum + row.price * row.quantity,
    0,
  );
  const now = Date.now();
  const orderId = crypto.randomUUID();

  const statements = [
    db.insert(orders).values({
      id: orderId,
      userId,
      status: 'pending',
      recipientName: input.recipientName.trim(),
      recipientPhone: input.recipientPhone,
      shippingAddress: input.shippingAddress.trim(),
      note: input.note ?? null,
      totalAmount,
      restocked: 0,
      createdAt: now,
      updatedAt: now,
    }),
    ...cartRows.map((row) =>
      db.insert(orderItems).values({
        id: crypto.randomUUID(),
        orderId,
        productId: row.productId,
        quantity: row.quantity,
        unitPrice: row.price,
      }),
    ),
    ...cartRows.map((row) =>
      db
        .update(products)
        .set({
          stockQuantity: sql`${products.stockQuantity} - ${row.quantity}`,
          updatedAt: now,
        })
        .where(eq(products.id, row.productId)),
    ),
    db.delete(cartItems).where(eq(cartItems.userId, userId)),
    db.insert(orderIdempotency).values({
      id: crypto.randomUUID(),
      key: idempotencyKey,
      userId,
      orderId,
      createdAt: now,
    }),
  ];

  try {
    await db.batch(statements as never);
  } catch (error) {
    // Va chạm unique (user_id, key): một request cùng key đã thắng → replay.
    const winner = await db
      .select({ orderId: orderIdempotency.orderId })
      .from(orderIdempotency)
      .where(
        and(
          eq(orderIdempotency.userId, userId),
          eq(orderIdempotency.key, idempotencyKey),
        ),
      )
      .get();
    if (winner) {
      const existing = await loadOrder(env, winner.orderId, userId);
      if (existing) return { ok: true, order: existing, replay: true };
    }
    throw error;
  }

  await invalidateCatalog(env, {
    productIds: cartRows.map((row) => row.productId),
  });
  const created = await loadOrder(env, orderId, userId);
  return created
    ? { ok: true, order: created }
    : { ok: false, code: 'NOT_FOUND' };
}

async function paginateOrders(
  env: Env,
  conditions: ReturnType<typeof and>[],
  page: number,
  limit: number,
): Promise<Paginated<OrderDTO>> {
  const db = createDb(env);
  const where = and(...conditions);
  const countRows = await db.select({ id: orders.id }).from(orders).where(where);
  const rows = await db
    .select()
    .from(orders)
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(limit)
    .offset((page - 1) * limit);

  return {
    items: rows.map((row) => toOrderDTO(row)),
    meta: {
      page,
      limit,
      total: countRows.length,
      totalPages: Math.ceil(countRows.length / limit),
    },
  };
}

export function listMyOrders(
  env: Env,
  userId: string,
  page: number,
  limit: number,
  status?: OrderStatus,
) {
  const conditions = [eq(orders.userId, userId)];
  if (status) conditions.push(eq(orders.status, status));
  return paginateOrders(env, conditions, page, limit);
}

export function listAllOrders(
  env: Env,
  page: number,
  limit: number,
  status?: OrderStatus,
) {
  const conditions = status ? [eq(orders.status, status)] : [];
  return paginateOrders(env, conditions, page, limit);
}

export const getMyOrder = (env: Env, userId: string, id: string) =>
  loadOrder(env, id, userId);

export const getAnyOrder = (env: Env, id: string) => loadOrder(env, id);

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
};

export async function cancelOrder(
  env: Env,
  id: string,
  userId?: string,
): Promise<OrderResult> {
  const db = createDb(env);
  const conditions = [eq(orders.id, id)];
  if (userId) conditions.push(eq(orders.userId, userId));

  const order = await db.select().from(orders).where(and(...conditions)).get();
  if (!order) return { ok: false, code: 'NOT_FOUND' };
  if (!['pending', 'confirmed'].includes(order.status)) {
    return { ok: false, code: 'INVALID_STATUS_TRANSITION' };
  }
  if (order.restocked === 1) return { ok: false, code: 'ALREADY_RESTOCKED' };

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, id));
  const now = Date.now();

  await db.batch([
    db
      .update(orders)
      .set({ status: 'cancelled', restocked: 1, updatedAt: now })
      .where(eq(orders.id, id)),
    ...items.map((item) =>
      db
        .update(products)
        .set({
          stockQuantity: sql`${products.stockQuantity} + ${item.quantity}`,
          updatedAt: now,
        })
        .where(eq(products.id, item.productId)),
    ),
  ] as never);

  await invalidateCatalog(env, { productIds: items.map((item) => item.productId) });
  const updated = await loadOrder(env, id);
  return updated ? { ok: true, order: updated } : { ok: false, code: 'NOT_FOUND' };
}

export async function updateOrderStatus(
  env: Env,
  id: string,
  status: OrderStatus,
): Promise<OrderResult> {
  const db = createDb(env);
  const current = await db.select().from(orders).where(eq(orders.id, id)).get();
  if (!current) return { ok: false, code: 'NOT_FOUND' };
  if (current.status === status) {
    const existing = await loadOrder(env, id);
    return existing ? { ok: true, order: existing } : { ok: false, code: 'NOT_FOUND' };
  }
  if (!TRANSITIONS[current.status].includes(status)) {
    return { ok: false, code: 'INVALID_STATUS_TRANSITION' };
  }
  if (status === 'cancelled') return cancelOrder(env, id);

  await db
    .update(orders)
    .set({ status, updatedAt: Date.now() })
    .where(eq(orders.id, id));
  const updated = await loadOrder(env, id);
  return updated ? { ok: true, order: updated } : { ok: false, code: 'NOT_FOUND' };
}

/** Endpoint dự phòng "/admin/orders/:id/restock" — chỉ áp dụng khi chưa hoàn tồn. */
export async function restockCancelledOrder(env: Env, id: string): Promise<OrderResult> {
  const db = createDb(env);
  const order = await db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order || order.status !== 'cancelled') return { ok: false, code: 'NOT_FOUND' };
  if (order.restocked === 1) return { ok: false, code: 'ALREADY_RESTOCKED' };

  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
  const now = Date.now();
  await db.batch([
    db.update(orders).set({ restocked: 1, updatedAt: now }).where(eq(orders.id, id)),
    ...items.map((item) =>
      db
        .update(products)
        .set({
          stockQuantity: sql`${products.stockQuantity} + ${item.quantity}`,
          updatedAt: now,
        })
        .where(eq(products.id, item.productId)),
    ),
  ] as never);

  await invalidateCatalog(env, { productIds: items.map((item) => item.productId) });
  const updated = await loadOrder(env, id);
  return updated ? { ok: true, order: updated } : { ok: false, code: 'NOT_FOUND' };
}
