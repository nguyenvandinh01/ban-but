import type {
  CartDTO,
  CategoryDTO,
  OrderDTO,
  OrderItemDTO,
  ProductDTO,
  UserDTO,
} from '@penstore/shared';
import type { Env } from '../env';
import type {
  CategoryRow,
  OrderItemRow,
  OrderRow,
  ProductRow,
  UserRow,
} from '../db/schema';
import { buildImageUrl } from './image';

export function toUserDTO(row: UserRow): UserDTO {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    role: row.role,
  };
}

export function toCategoryDTO(row: CategoryRow, productCount?: number): CategoryDTO {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    ...(productCount === undefined ? {} : { productCount }),
  };
}

export function toProductDTO(env: Env, row: ProductRow): ProductDTO {
  return {
    id: row.id,
    categoryId: row.categoryId,
    name: row.name,
    slug: row.slug,
    description: row.description,
    price: row.price,
    stockQuantity: row.stockQuantity,
    imageUrl: buildImageUrl(env, row.imageKey),
    isActive: row.isActive === 1,
  };
}

export function toOrderItemDTO(row: OrderItemRow, productName: string): OrderItemDTO {
  return {
    productId: row.productId,
    productName,
    quantity: row.quantity,
    unitPrice: row.unitPrice,
  };
}

export function toOrderDTO(row: OrderRow, items?: OrderItemDTO[]): OrderDTO {
  return {
    id: row.id,
    status: row.status,
    recipientName: row.recipientName,
    recipientPhone: row.recipientPhone,
    shippingAddress: row.shippingAddress,
    note: row.note,
    totalAmount: row.totalAmount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    ...(items ? { items } : {}),
  };
}

export function toCartDTO(items: CartDTO['items']): CartDTO {
  return {
    items,
    subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
  };
}
