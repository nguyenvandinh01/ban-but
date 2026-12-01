import { Link } from 'react-router-dom';
import type { OrderDTO } from '@penstore/shared';
import { Button } from '../ui/Button';
import { StatusBadge } from './StatusBadge';
import { formatCurrency, formatDate } from '../../utils/format';

export function OrderCard({
  order,
  onCancel,
  cancelling = false,
  cancelHrefBase = '/orders',
}: {
  order: OrderDTO;
  onCancel?: () => void;
  cancelling?: boolean;
  cancelHrefBase?: string;
}) {
  const canCancel = onCancel && ['pending', 'confirmed'].includes(order.status);

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-400">Mã đơn · {order.id.slice(0, 8)}</p>
          <p className="mt-1 text-sm font-semibold text-slate-800">
            {formatDate(order.createdAt)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-500">Tổng thanh toán</p>
          <p className="text-lg font-bold text-indigo-700">
            {formatCurrency(order.totalAmount)}
          </p>
        </div>
        <div className="flex gap-2">
          {canCancel && (
            <Button variant="outline" size="sm" onClick={onCancel} loading={cancelling}>
              Hủy đơn
            </Button>
          )}
          <Link
            to={`${cancelHrefBase}/${order.id}`}
            className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            Xem chi tiết
          </Link>
        </div>
      </div>
    </article>
  );
}
