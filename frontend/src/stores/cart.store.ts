import { create } from 'zustand';
import type { CartDTO } from '@penstore/shared';

type CartState = CartDTO & {
  setCart: (cart: CartDTO) => void;
  clearCart: () => void;
};

/** Mirror của giỏ hàng từ API để header hiển thị badge tức thì. */
export const useCartStore = create<CartState>((set) => ({
  items: [],
  subtotal: 0,
  setCart: ({ items, subtotal }) => set({ items, subtotal }),
  clearCart: () => set({ items: [], subtotal: 0 }),
}));
