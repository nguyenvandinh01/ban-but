import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/order/StatusBadge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/Modal';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useCancelOrder, useMyOrder } from '../hooks/useOrders';
import { formatCurrency, formatDate } from '../utils/format';

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [confirming, setConfirming] = useState(false);
  const order = useMyOrder(id);
  const cancel = useCancelOrder();

  if (order.isLoading) return <LoadingState label="Đang tải đơn hàng..." />;
  if (order.isError || !order.data) {
    return (
      <ErrorState
        message={order.error?.message ?? 'Không tìm thấy đơn hàng'}
        onRetry={() => order.refetch()}
      />
    );
  }

  const data = order.data;
  const canCancel = ['pending', 'confirmed'].includes(data.status);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Chi tiết đơn hàng</h1>
          <p className="mt-1 text-sm text-slate-500">Mã đơn: {data.id}</p>
        </div>
        <StatusBadge status={data.status} />
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Sản phẩm</h2>
        <div className="mt-4 divide-y divide-slate-100">
          {data.items.map((item) => (
            <div key={item.productId} className="flex justify-between gap-4 py-3 text-sm">
              <div>
                <p className="font-medium text-slate-800">{item.productName}</p>
                <p className="text-slate-500">
                  {formatCurrency(item.unitPrice)} × {item.quantity}
                </p>
              </div>
              <p className="font-semibold text-slate-900">
                {formatCurrency(item.unitPrice * item.quantity)}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-between border-t border-slate-100 pt-4">
          <span className="font-semibold">Tổng cộng</span>
          <span className="text-xl font-bold text-indigo-700">
            {formatCurrency(data.totalAmount)}
          </span>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Thông tin giao hàng</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-slate-500">Người nhận</dt><dd className="font-medium">{data.recipientName}</dd></div>
          <div><dt className="text-slate-500">Điện thoại</dt><dd className="font-medium">{data.recipientPhone}</dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">Địa chỉ</dt><dd className="font-medium">{data.shippingAddress}</dd></div>
          <div className="sm:col-span-2"><dt className="text-slate-500">Ghi chú</dt><dd>{data.note ?? '—'}</dd></div>
          <div><dt className="text-slate-500">Ngày đặt</dt><dd>{formatDate(data.createdAt)}</dd></div>
          <div><dt className="text-slate-500">Cập nhật lần cuối</dt><dd>{formatDate(data.updatedAt)}</dd></div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to="/orders"><Button variant="outline">Về lịch sử đơn hàng</Button></Link>
        {canCancel && (
          <Button variant="danger" onClick={() => setConfirming(true)} disabled={cancel.isPending}>
            Hủy đơn hàng
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Hủy đơn hàng?"
        message="Hệ thống sẽ hoàn lại số lượng sản phẩm vào kho. Bạn chắc chắn muốn hủy đơn này?"
        confirmLabel="Hủy đơn"
        loading={cancel.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          cancel.mutate(data.id, {
            onSuccess: () => {
              setConfirming(false);
              order.refetch();
            },
          })
        }
      />
    </div>
  );
}
