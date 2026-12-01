import type { OrderStatus, SortOption, UserRole } from './enums';

/** Envelope response thống nhất cho mọi endpoint (xem §5.1 của PROJECT_DESIGN.md). */
export type ApiSuccess<T> = {
  success: true;
  data: T;
  message?: string;
};

export type ApiError = {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type Paginated<T> = {
  items: T[];
  meta: PaginationMeta;
};

export type UserDTO = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
};

export type CategoryDTO = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  productCount?: number;
};

export type ProductDTO = {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  stockQuantity: number;
  imageUrl: string | null;
  isActive: boolean;
};

export type CartItemDTO = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  lineTotal: number;
};

export type CartDTO = {
  items: CartItemDTO[];
  subtotal: number;
};

export type OrderItemDTO = {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
};

export type OrderDTO = {
  id: string;
  status: OrderStatus;
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  note: string | null;
  totalAmount: number;
  createdAt: number;
  updatedAt: number;
  items?: OrderItemDTO[];
};

/** Query params của GET /api/v1/products. */
export type ProductQuery = {
  page?: number;
  limit?: number;
  category?: string;
  q?: string;
  sort?: SortOption;
  minPrice?: number;
  maxPrice?: number;
};
