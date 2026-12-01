/** Các enum dùng chung giữa frontend và backend. */
export const USER_ROLES = ['customer', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ORDER_STATUSES = [
  'pending',
  'confirmed',
  'shipping',
  'completed',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const SORT_OPTIONS = ['newest', 'price_asc', 'price_desc', 'name'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
