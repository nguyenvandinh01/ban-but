import { useState } from 'react';
import type { OrderStatus } from '@penstore/shared';
import { StatusBadge } from '../../components/order/StatusBadge';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { formatCurrency, formatDate } from '../../utils/format';
import { useAdminOrder, useAdminOrders, useRestockOrder, useUpdateOrderStatus } from '../../hooks/useOrders';
import type { OrderFilter } from '../../types';

const statusOptions: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'shipping', label: 'Đang giao' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
];

const nextStatuses: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
};

export function AdminOrdersPage() {
  const [status, setStatus] = useState<OrderFilter>('all');
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const orders = useAdminOrders({ page, limit: 10, status });
  const detail = useAdminOrder(selectedId ?? undefined);
  const updateStatus = useUpdateOrderStatus();
  const restock = useRestockOrder();

  if (orders.isLoading) return <LoadingState />;
  if (orders.isError) {
    return <ErrorState message={orders.error.message} onRetry={() => orders.refetch()} />;
  }

  const current = detail.data;
  const busy = updateStatus.isPending || restock.isPending;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Quản lý đơn hàng</h1>
          <p className="mt-1 text-sm text-slate-500">
            {orders.data?.meta.total ?? 0} đơn hàng trong hệ thống
          </p>
        </div>
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as OrderFilter);
            setPage(1);
          }}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Mã đơn</th>
              <th className="px-5 py-3">Ngày đặt</th>
              <th className="px-5 py-3">Người nhận</th>
              <th className="px-5 py-3">Tổng tiền</th>
              <th className="px-5 py-3">Trạng thái</th>
              <th className="px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.data?.items.map((order) => (
              <tr key={order.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-mono text-xs">{order.id.slice(0, 8)}</td>
                <td className="px-5 py-3">{formatDate(order.createdAt)}</td>
                <td className="px-5 py-3">{order.recipientName}</td>
                <td className="px-5 py-3 font-medium">{formatCurrency(order.totalAmount)}</td>
                <td className="px-5 py-3"><StatusBadge status={order.status} /></td>
                <td className="px-5 py-3 text-right">
                  <Button variant="outline" size="sm" onClick={() => setSelectedId(order.id)}>
                    Xử lý
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {orders.data && <Pagination meta={orders.data.meta} onChange={setPage} />}

      <Modal
        title="Chi tiết đơn hàng"
        open={selectedId !== null}
        onClose={() => setSelectedId(null)}
        size="lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setSelectedId(null)}>
            Đóng
          </Button>
        }
      >
        {detail.isLoading && <LoadingState label="Đang tải chi tiết..." />}
        {detail.isError && <ErrorState message={detail.error.message} onRetry={() => detail.refetch()} />}
        {current && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={current.status} />
              <span className="font-mono text-xs text-slate-400">{current.id}</span>
            </div>

            <div className="rounded-xl bg-slate-50 p-4 text-sm">
              <p><strong>{current.recipientName}</strong> — {current.recipientPhone}</p>
              <p className="text-slate-600">{current.shippingAddress}</p>
              {current.note && <p className="mt-1 text-slate-500">Ghi chú: {current.note}</p>}
            </div>

            <div className="divide-y divide-slate-100">
              {current.items.map((item) => (
                <div key={item.productId} className="flex justify-between py-2 text-sm">
                  <span>{item.productName} × {item.quantity}</span>
                  <span>{formatCurrency(item.unitPrice * item.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-3 font-semibold">
              <span>Tổng cộng</span>
              <span className="text-indigo-700">{formatCurrency(current.totalAmount)}</span>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <p className="mb-2 text-sm font-medium text-slate-700">Cập nhật trạng thái</p>
              <div className="flex flex-wrap gap-2">
                {nextStatuses[current.status].length === 0 ? (
                  <p className="text-sm text-slate-400">
                    Đơn hàng đã ở trạng thái cuối.{' '}
                    {current.status === 'cancelled' && (
                      <button
                        onClick={() => restock.mutate(current.id)}
                        disabled={busy}
                        className="text-indigo-600 underline"
                      >
                        Hoàn tồn (nếu cần)
                      </button>
                    )}
                  </p>
                ) : (
                  nextStatuses[current.status].map((next) => (
                    <Button
                      key={next}
                      size="sm"
                      variant={next === 'cancelled' ? 'danger' : 'primary'}
                      disabled={busy}
                      loading={busy && updateStatus.isPending}
                      onClick={() =>
                        updateStatus.mutate(
                          { id: current.id, status: next },
                          { onSuccess: () => detail.refetch() },
                        )
                      }
                    >
                      {next === 'cancelled'
                        ? 'Hủy đơn'
                        : next === 'confirmed'
                          ? 'Xác nhận'
                          : next === 'shipping'
                            ? 'Giao hàng'
                            : 'Hoàn tất'}
                    </Button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
