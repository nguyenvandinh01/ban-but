import type { CartItemDTO } from '@penstore/shared';
import { Button } from '../ui/Button';
import { MinusIcon, PlusIcon, TrashIcon } from '../ui/Icons';
import { formatCurrency } from '../../utils/format';

export function CartItemRow({
  item,
  onQuantity,
  onRemove,
  busy = false,
}: {
  item: CartItemDTO;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
  busy?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-slate-900">{item.name}</p>
        <p className="mt-1 text-sm text-indigo-700">{formatCurrency(item.price)} / cái</p>
      </div>

      <div className="flex items-center rounded-lg border border-slate-200">
        <button
          onClick={() => onQuantity(item.quantity - 1)}
          disabled={busy || item.quantity <= 1}
          className="p-2 text-slate-500 disabled:opacity-30 hover:text-indigo-600"
          aria-label="Giảm số lượng"
        >
          <MinusIcon className="h-4 w-4" />
        </button>
        <span className="w-9 text-center text-sm font-semibold">{item.quantity}</span>
        <button
          onClick={() => onQuantity(item.quantity + 1)}
          disabled={busy}
          className="p-2 text-slate-500 disabled:opacity-30 hover:text-indigo-600"
          aria-label="Tăng số lượng"
        >
          <PlusIcon className="h-4 w-4" />
        </button>
      </div>

      <p className="w-28 text-right font-semibold text-slate-900">
        {formatCurrency(item.lineTotal)}
      </p>
      <Button
        variant="ghost"
        size="sm"
        onClick={onRemove}
        disabled={busy}
        aria-label={`Xóa ${item.name}`}
      >
        <TrashIcon className="h-4 w-4 text-red-500" />
      </Button>
    </div>
  );
}
