import type { OrderDTO, Paginated } from '@penstore/shared';
import {
  apiGet,
  apiPatch,
  apiPost,
  apiPostWithHeaders,
} from '../api/client';
import { toQueryString } from '../api/query';
import type { CheckoutInput, OrderDetailDTO, OrderFilter } from '../types';

export const createOrder = (input: CheckoutInput, idempotencyKey: string) =>
  apiPostWithHeaders<OrderDetailDTO>('/orders', input, {
    'Idempotency-Key': idempotencyKey,
  });

export const getMyOrders = (params: {
  page?: number;
  limit?: number;
  status?: OrderFilter;
}) =>
  apiGet<Paginated<OrderDTO>>(
    `/orders${toQueryString({
      page: params.page,
      limit: params.limit,
      status: params.status === 'all' ? undefined : params.status,
    })}`,
  );

export const getMyOrder = (id: string) =>
  apiGet<OrderDetailDTO>(`/orders/${encodeURIComponent(id)}`);

export const cancelMyOrder = (id: string) =>
  apiPost<OrderDetailDTO>(`/orders/${encodeURIComponent(id)}/cancel`);

export const getAdminOrders = (params: {
  page?: number;
  limit?: number;
  status?: OrderFilter;
}) =>
  apiGet<Paginated<OrderDTO>>(
    `/admin/orders${toQueryString({
      page: params.page,
      limit: params.limit,
      status: params.status === 'all' ? undefined : params.status,
    })}`,
  );

export const getAdminOrder = (id: string) =>
  apiGet<OrderDetailDTO>(`/admin/orders/${encodeURIComponent(id)}`);

export const updateOrderStatus = (id: string, status: string) =>
  apiPatch<OrderDetailDTO>(`/admin/orders/${encodeURIComponent(id)}/status`, {
    status,
  });

export const restockOrder = (id: string) =>
  apiPost<OrderDetailDTO>(`/admin/orders/${encodeURIComponent(id)}/restock`);
