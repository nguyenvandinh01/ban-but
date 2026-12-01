import { and, eq } from 'drizzle-orm';
import type { CartDTO } from '@penstore/shared';
import { createDb } from '../db/client';
import { cartItems, products } from '../db/schema';
import type { Env } from '../env';
import { toCartDTO } from '../utils/mappers';

export type CartResult =
  | { ok: true; cart: CartDTO }
  | {
      ok: false;
      code: 'NOT_FOUND' | 'OUT_OF_STOCK' | 'PRODUCT_UNAVAILABLE';
    };

export async function getCart(env: Env, userId: string): Promise<CartDTO> {
  const db = createDb(env);
  const rows = await db
    .select({
      productId: products.id,
      name: products.name,
      price: products.price,
      quantity: cartItems.quantity,
      imageKey: products.imageKey,
      stockQuantity: products.stockQuantity,
      isActive: products.isActive,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .where(eq(cartItems.userId, userId));

  return toCartDTO(
    rows.map((row) => ({
      productId: row.productId,
      name: row.name,
      price: row.price,
      quantity: row.quantity,
      lineTotal: row.price * row.quantity,
    })),
  );
}

export async function addToCart(
  env: Env,
  userId: string,
  productId: string,
  quantity: number,
): Promise<CartResult> {
  const db = createDb(env);
  const product = await db
    .select()
    .from(products)
    .where(eq(products.id, productId))
    .get();

  if (!product) return { ok: false, code: 'NOT_FOUND' };
  if (product.isActive !== 1) return { ok: false, code: 'PRODUCT_UNAVAILABLE' };

  const current = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
    .get();
  const nextQuantity = (current?.quantity ?? 0) + quantity;
  if (nextQuantity > product.stockQuantity) return { ok: false, code: 'OUT_OF_STOCK' };

  if (current) {
    await db
      .update(cartItems)
      .set({ quantity: nextQuantity })
      .where(eq(cartItems.id, current.id));
  } else {
    await db.insert(cartItems).values({
      id: crypto.randomUUID(),
      userId,
      productId,
      quantity,
      createdAt: Date.now(),
    });
  }
  return { ok: true, cart: await getCart(env, userId) };
}

export async function updateCartItem(
  env: Env,
  userId: string,
  productId: string,
  quantity: number,
): Promise<CartResult> {
  const db = createDb(env);
  const item = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)))
    .get();
  if (!item) return { ok: false, code: 'NOT_FOUND' };

  const product = await db.select().from(products).where(eq(products.id, productId)).get();
  if (!product) return { ok: false, code: 'NOT_FOUND' };
  if (product.isActive !== 1) return { ok: false, code: 'PRODUCT_UNAVAILABLE' };
  if (quantity > product.stockQuantity) return { ok: false, code: 'OUT_OF_STOCK' };

  await db.update(cartItems).set({ quantity }).where(eq(cartItems.id, item.id));
  return { ok: true, cart: await getCart(env, userId) };
}

export async function removeCartItem(env: Env, userId: string, productId: string) {
  await createDb(env)
    .delete(cartItems)
    .where(and(eq(cartItems.userId, userId), eq(cartItems.productId, productId)));
  return getCart(env, userId);
}

export async function clearCart(env: Env, userId: string) {
  await createDb(env).delete(cartItems).where(eq(cartItems.userId, userId));
  return getCart(env, userId);
}
