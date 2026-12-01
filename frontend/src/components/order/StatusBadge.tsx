import type { OrderStatus } from '@penstore/shared';

const config: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: 'Chờ xác nhận', className: 'bg-amber-50 text-amber-700 ring-amber-200' },
  confirmed: { label: 'Đã xác nhận', className: 'bg-blue-50 text-blue-700 ring-blue-200' },
  shipping: { label: 'Đang giao', className: 'bg-indigo-50 text-indigo-700 ring-indigo-200' },
  completed: { label: 'Hoàn tất', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  cancelled: { label: 'Đã hủy', className: 'bg-slate-100 text-slate-600 ring-slate-200' },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const item = config[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${item.className}`}
    >
      {item.label}
    </span>
  );
}
