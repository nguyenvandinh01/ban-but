import { useState } from 'react';
import { Link } from 'react-router-dom';
import { OrderCard } from '../components/order/OrderCard';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { useCancelOrder, useMyOrders } from '../hooks/useOrders';
import type { OrderFilter } from '../types';

const statusOptions: { value: OrderFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'Chờ xác nhận' },
  { value: 'confirmed', label: 'Đã xác nhận' },
  { value: 'shipping', label: 'Đang giao' },
  { value: 'completed', label: 'Hoàn tất' },
  { value: 'cancelled', label: 'Đã hủy' },
];

export function OrdersPage() {
  const [status, setStatus] = useState<OrderFilter>('all');
  const [page, setPage] = useState(1);
  const [cancelId, setCancelId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useMyOrders({
    page,
    limit: 10,
    status,
  });
  const cancel = useCancelOrder();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Lịch sử mua hàng</h1>
          <p className="mt-1 text-sm text-slate-500">Theo dõi các đơn hàng bạn đã đặt</p>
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

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="Chưa có đơn hàng nào"
          description="Khi bạn đặt hàng, các đơn sẽ hiển thị tại đây."
          action={<Link to="/products"><Button className="mt-2">Xem sản phẩm</Button></Link>}
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.items.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                cancelling={cancel.isPending && cancelId === order.id}
                onCancel={() => setCancelId(order.id)}
              />
            ))}
          </div>
          <Pagination meta={data.meta} onChange={setPage} />
        </>
      )}

      <ConfirmDialog
        open={cancelId !== null}
        title="Hủy đơn hàng?"
        message="Đơn hàng sẽ bị hủy và số lượng sản phẩm sẽ được hoàn lại vào kho. Hành động này không thể hoàn tác."
        confirmLabel="Hủy đơn"
        loading={cancel.isPending}
        onClose={() => setCancelId(null)}
        onConfirm={() => {
          if (!cancelId) return;
          cancel.mutate(cancelId, { onSuccess: () => setCancelId(null) });
        }}
      />
    </div>
  );
}
