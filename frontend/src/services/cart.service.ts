import type { CartDTO } from '@penstore/shared';
import { apiDelete, apiGet, apiPost, apiPut } from '../api/client';

export const getCart = () => apiGet<CartDTO>('/cart');

export const addToCart = (productId: string, quantity: number) =>
  apiPost<CartDTO>('/cart/items', { productId, quantity });

export const updateCartItem = (productId: string, quantity: number) =>
  apiPut<CartDTO>(`/cart/items/${encodeURIComponent(productId)}`, { quantity });

export const removeCartItem = (productId: string) =>
  apiDelete<CartDTO>(`/cart/items/${encodeURIComponent(productId)}`);

export const clearCart = () => apiDelete<CartDTO>('/cart');
