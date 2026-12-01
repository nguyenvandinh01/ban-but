import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CartItemRow } from '../components/cart/CartItemRow';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/Modal';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { ArrowRightIcon } from '../components/ui/Icons';
import { useCart } from '../hooks/useCart';
import { formatCurrency } from '../utils/format';

export function CartPage() {
  const navigate = useNavigate();
  const [confirmClear, setConfirmClear] = useState(false);
  const {
    items,
    subtotal,
    itemCount,
    update,
    remove,
    clearAll,
    isLoading,
    isError,
    error,
    refetch,
  } = useCart();

  if (isLoading) return <LoadingState label="Đang tải giỏ hàng..." />;
  if (isError) {
    return <ErrorState message={error?.message ?? 'Lỗi'} onRetry={() => refetch()} />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Giỏ hàng của bạn đang trống"
        description="Hãy thêm vài cây bút yêu thích để bắt đầu nhé."
        action={
          <Link to="/products">
            <Button className="mt-2">Xem sản phẩm</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Giỏ hàng</h1>
          <p className="mt-1 text-sm text-slate-500">{itemCount} sản phẩm trong giỏ</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setConfirmClear(true)}
          disabled={clearAll.isPending}
        >
          Xóa toàn bộ
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="rounded-2xl border border-slate-200 bg-white px-5 shadow-sm">
          {items.map((item) => (
            <CartItemRow
              key={item.productId}
              item={item}
              busy={update.isPending || remove.isPending}
              onQuantity={(quantity) => update.mutate({ productId: item.productId, quantity })}
              onRemove={() => remove.mutate(item.productId)}
            />
          ))}
        </section>

        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-slate-900">Tóm tắt đơn hàng</h2>
          <div className="mt-4 space-y-2 text-sm text-slate-600">
            <div className="flex justify-between">
              <span>Tạm tính</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Giao hàng</span>
              <span className="text-emerald-600">Miễn phí</span>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="font-semibold text-slate-800">Tổng cộng</span>
            <span className="text-xl font-bold text-indigo-700">
              {formatCurrency(subtotal)}
            </span>
          </div>
          <Button
            className="mt-5 w-full"
            onClick={() => navigate('/checkout')}
          >
            Tiến hành thanh toán <ArrowRightIcon className="h-4 w-4" />
          </Button>
          <p className="mt-3 text-center text-xs text-slate-400">
            Thanh toán khi nhận hàng (COD)
          </p>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmClear}
        title="Xóa toàn bộ giỏ hàng?"
        message="Tất cả sản phẩm trong giỏ sẽ bị xóa. Hành động này không thể hoàn tác."
        confirmLabel="Xóa giỏ"
        loading={clearAll.isPending}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAll.mutate(undefined, { onSuccess: () => setConfirmClear(false) });
        }}
      />
    </div>
  );
}
