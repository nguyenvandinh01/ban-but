import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserDTO } from '@penstore/shared';
import { setUnauthorizedHandler } from '../api/client';
import { getMe, login, logout, register } from '../services/auth.service';
import { useAuthStore } from '../stores/auth.store';
import { useCartStore } from '../stores/cart.store';
import { toast } from '../stores/toast.store';
import { errorMessage } from '../utils/errors';
import type { AuthInput, RegisterInput } from '../types';

/** Đồng bộ cookie JWT với Zustand khi ứng dụng khởi động. */
export function useAuthBootstrap() {
  const setUser = useAuthStore((state) => state.setUser);
  const setStatus = useAuthStore((state) => state.setStatus);
  const queryClient = useQueryClient();

  // Bất kỳ API nào trả 401 → phiên đã hết hạn/bị khóa: xóa sạch state phía client.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      const current = useAuthStore.getState();
      if (current.status !== 'authenticated') return;
      current.clear();
      useCartStore.getState().clearCart();
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.removeQueries({ queryKey: ['cart'] });
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  const query = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  useEffect(() => {
    if (query.isSuccess) {
      setUser(query.data);
      setStatus('authenticated');
    } else if (query.isError) {
      setUser(null);
      setStatus('guest');
    }
  }, [query.isSuccess, query.isError, query.data, setUser, setStatus]);

  return { isLoading: query.isPending };
}

function useSessionMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<UserDTO>,
) {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((state) => state.setUser);
  const setStatus = useAuthStore((state) => state.setStatus);

  return useMutation({
    mutationFn,
    onSuccess: (user) => {
      setUser(user);
      setStatus('authenticated');
      queryClient.setQueryData(['auth', 'me'], user);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      toast.success('Chào mừng bạn đến PenStore!');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useLogin() {
  return useSessionMutation<AuthInput>(login);
}

export function useRegister() {
  return useSessionMutation<RegisterInput>(register);
}

export function useLogout() {
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((state) => state.clear);
  const clearCartState = useCartStore((state) => state.clearCart);

  return useMutation({
    mutationFn: logout,
    onSuccess: () => {
      clearAuth();
      clearCartState();
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.removeQueries({ queryKey: ['cart'] });
      toast.info('Đã đăng xuất');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
