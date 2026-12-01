import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelMyOrder,
  createOrder,
  getAdminOrder,
  getAdminOrders,
  getMyOrder,
  getMyOrders,
  restockOrder,
  updateOrderStatus,
} from '../services/order.service';
import { toast } from '../stores/toast.store';
import { errorMessage } from '../utils/errors';
import type { CheckoutInput, OrderFilter } from '../types';

type OrderParams = { page?: number; limit?: number; status?: OrderFilter };

/** Đơn hàng làm thay đổi tồn kho → phải làm mới cả giỏ, đơn và sản phẩm. */
function useSalesInvalidation() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['order'] });
    queryClient.invalidateQueries({ queryKey: ['products'] });
    queryClient.invalidateQueries({ queryKey: ['product'] });
  };
}

export function useMyOrders(params: OrderParams = {}) {
  return useQuery({
    queryKey: ['orders', 'mine', params],
    queryFn: () => getMyOrders(params),
  });
}

export function useMyOrder(id: string | undefined) {
  return useQuery({
    queryKey: ['order', 'mine', id],
    queryFn: () => getMyOrder(id!),
    enabled: Boolean(id),
  });
}

export function useAdminOrders(params: OrderParams = {}) {
  return useQuery({
    queryKey: ['orders', 'admin', params],
    queryFn: () => getAdminOrders(params),
  });
}

export function useAdminOrder(id: string | undefined) {
  return useQuery({
    queryKey: ['order', 'admin', id],
    queryFn: () => getAdminOrder(id!),
    enabled: Boolean(id),
  });
}

export function useCreateOrder() {
  const invalidate = useSalesInvalidation();

  return useMutation({
    mutationFn: ({ input, key }: { input: CheckoutInput; key: string }) =>
      createOrder(input, key),
    onSuccess: () => {
      invalidate();
      toast.success('Đặt hàng thành công!');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useCancelOrder() {
  const invalidate = useSalesInvalidation();

  return useMutation({
    mutationFn: (id: string) => cancelMyOrder(id),
    onSuccess: () => {
      invalidate();
      toast.success('Đã hủy đơn hàng và hoàn tồn');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useUpdateOrderStatus() {
  const invalidate = useSalesInvalidation();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateOrderStatus(id, status),
    onSuccess: () => {
      invalidate();
      toast.success('Cập nhật trạng thái thành công');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useRestockOrder() {
  const invalidate = useSalesInvalidation();

  return useMutation({
    mutationFn: (id: string) => restockOrder(id),
    onSuccess: () => {
      invalidate();
      toast.success('Đã hoàn tồn cho đơn hàng');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
