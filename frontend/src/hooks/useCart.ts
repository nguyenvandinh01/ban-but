import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  addToCart,
  clearCart as clearCartApi,
  getCart,
  removeCartItem,
  updateCartItem,
} from '../services/cart.service';
import { useAuthStore } from '../stores/auth.store';
import { useCartStore } from '../stores/cart.store';
import { toast } from '../stores/toast.store';
import { errorMessage } from '../utils/errors';

export function useCart() {
  const status = useAuthStore((state) => state.status);
  const setCartState = useCartStore((state) => state.setCart);
  const clearCartState = useCartStore((state) => state.clearCart);
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['cart'],
    queryFn: getCart,
    enabled: status === 'authenticated',
  });

  useEffect(() => {
    if (query.data) setCartState(query.data);
  }, [query.data, setCartState]);

  const add = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      addToCart(productId, quantity),
    onSuccess: (cart) => {
      queryClient.setQueryData(['cart'], cart);
      toast.success('Đã thêm vào giỏ hàng');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const update = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      updateCartItem(productId, quantity),
    onSuccess: (cart) => queryClient.setQueryData(['cart'], cart),
    onError: (error) => toast.error(errorMessage(error)),
  });

  const remove = useMutation({
    mutationFn: (productId: string) => removeCartItem(productId),
    onSuccess: (cart) => {
      queryClient.setQueryData(['cart'], cart);
      toast.success('Đã xóa sản phẩm khỏi giỏ');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const clearAll = useMutation({
    mutationFn: clearCartApi,
    onSuccess: (cart) => {
      queryClient.setQueryData(['cart'], cart);
      toast.success('Đã xóa toàn bộ giỏ hàng');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const items = query.data?.items ?? [];

  return {
    cart: query.data,
    items,
    subtotal: query.data?.subtotal ?? 0,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    add,
    update,
    remove,
    clearAll,
    clearLocal: clearCartState,
  };
}
