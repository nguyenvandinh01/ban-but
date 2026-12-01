import { Link, useParams } from 'react-router-dom';
import { StatusBadge } from '../components/order/StatusBadge';
import { Button } from '../components/ui/Button';
import { CheckIcon } from '../components/ui/Icons';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useMyOrder } from '../hooks/useOrders';
import { formatCurrency, formatDate } from '../utils/format';

export function OrderSuccessPage() {
  const { id } = useParams<{ id: string }>();
  const order = useMyOrder(id);

  if (order.isLoading) return <LoadingState label="Đang tải kết quả đặt hàng..." />;
  if (order.isError || !order.data) {
    return (
      <ErrorState
        message={order.error?.message ?? 'Không tìm thấy đơn hàng'}
        onRetry={() => order.refetch()}
      />
    );
  }

  const data = order.data;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <section className="rounded-3xl border border-emerald-100 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckIcon className="h-8 w-8" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">Đặt hàng thành công!</h1>
        <p className="mt-2 text-sm text-slate-500">
          Cảm ơn bạn đã mua hàng tại PenStore. Chúng tôi sẽ xử lý đơn của bạn sớm nhất.
        </p>
        <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-50 px-5 py-3">
          <span className="text-xs text-slate-500">Mã đơn</span>
          <span className="font-mono text-sm font-semibold text-slate-800">{data.id}</span>
          <StatusBadge status={data.status} />
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Chi tiết đơn hàng</h2>
        <p className="mt-1 text-xs text-slate-400">Ngày đặt: {formatDate(data.createdAt)}</p>
        <div className="mt-4 space-y-2">
          {data.items.map((item) => (
            <div key={item.productId} className="flex justify-between gap-3 text-sm text-slate-600">
              <span>{item.productName} × {item.quantity}</span>
              <span>{formatCurrency(item.unitPrice * item.quantity)}</span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="font-semibold">Tổng thanh toán</span>
          <span className="text-xl font-bold text-indigo-700">
            {formatCurrency(data.totalAmount)}
          </span>
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Giao tới: <strong>{data.recipientName}</strong> — {data.recipientPhone}<br />
          {data.shippingAddress}
        </p>
      </section>

      <div className="flex flex-wrap justify-center gap-3">
        <Link to={`/orders/${data.id}`}><Button variant="outline">Xem chi tiết đơn</Button></Link>
        <Link to="/products"><Button>Tiếp tục mua sắm</Button></Link>
      </div>
    </div>
  );
}
