import type {
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  ProductDTO,
  UserDTO,
} from '@penstore/shared';

export type ProductDetailDTO = ProductDTO & {
  images: { id: string; url: string; sortOrder: number }[];
};

export type OrderDetailDTO = OrderDTO & {
  items: OrderItemDTO[];
};

export type AdminUserDTO = UserDTO & {
  isLocked: boolean;
  createdAt: number;
};

export type UploadResult = { key: string; url: string };

export type OrderFilter = OrderStatus | 'all';

export type AuthInput = {
  email: string;
  password: string;
};

export type RegisterInput = AuthInput & {
  fullName: string;
  phone?: string;
};

export type CheckoutInput = {
  recipientName: string;
  recipientPhone: string;
  shippingAddress: string;
  note?: string;
};
