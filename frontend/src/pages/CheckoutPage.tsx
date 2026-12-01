import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Field';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { useCart } from '../hooks/useCart';
import { useCreateOrder } from '../hooks/useOrders';
import { useAuthStore } from '../stores/auth.store';
import { toast } from '../stores/toast.store';
import { formatCurrency } from '../utils/format';
import { isNonEmpty, isPhone, type FormErrors } from '../utils/validation';
import type { CheckoutInput } from '../types';

export function CheckoutPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { items, subtotal, isLoading, isError, error, refetch } = useCart();
  const createOrder = useCreateOrder();

  // Giữ cố định trong suốt vòng đời form để gửi lại không tạo đơn trùng.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const [form, setForm] = useState<CheckoutInput>({
    recipientName: user?.fullName ?? '',
    recipientPhone: user?.phone ?? '',
    shippingAddress: '',
    note: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  function setField(key: keyof CheckoutInput, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function validate(): boolean {
    const next: FormErrors = {};
    if (!isNonEmpty(form.recipientName)) next.recipientName = 'Vui lòng nhập tên người nhận';
    if (!isPhone(form.recipientPhone)) next.recipientPhone = 'Số điện thoại không hợp lệ';
    if (!isNonEmpty(form.shippingAddress) || form.shippingAddress.trim().length < 5) {
      next.shippingAddress = 'Vui lòng nhập địa chỉ nhận hàng (tối thiểu 5 ký tự)';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (items.length === 0) {
      toast.error('Giỏ hàng đang trống');
      return;
    }
    if (!validate()) return;

    createOrder.mutate(
      { input: form, key: idempotencyKey },
      {
        onSuccess: (order) => navigate(`/checkout/success/${order.id}`, { replace: true }),
      },
    );
  }

  if (isLoading) return <LoadingState label="Đang tải giỏ hàng..." />;
  if (isError) {
    return <ErrorState message={error?.message ?? 'Lỗi'} onRetry={() => refetch()} />;
  }
  if (items.length === 0) {
    return (
      <EmptyState
        title="Không có gì để thanh toán"
        description="Giỏ hàng của bạn đang trống."
        action={<Link to="/products"><Button className="mt-2">Xem sản phẩm</Button></Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Thanh toán</h1>
        <p className="mt-1 text-sm text-slate-500">
          Kiểm tra thông tin nhận hàng rồi xác nhận đặt đơn COD.
        </p>
      </div>

      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Thông tin nhận hàng</h2>
          <Input
            label="Họ và tên người nhận"
            value={form.recipientName}
            error={errors.recipientName}
            onChange={(event) => setField('recipientName', event.target.value)}
            placeholder="Nguyễn Văn A"
          />
          <Input
            label="Số điện thoại"
            value={form.recipientPhone}
            error={errors.recipientPhone}
            onChange={(event) => setField('recipientPhone', event.target.value)}
            placeholder="0912345678"
          />
          <Textarea
            label="Địa chỉ nhận hàng"
            value={form.shippingAddress}
            error={errors.shippingAddress}
            onChange={(event) => setField('shippingAddress', event.target.value)}
            placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành"
          />
          <Textarea
            label="Ghi chú (không bắt buộc)"
            value={form.note ?? ''}
            onChange={(event) => setField('note', event.target.value)}
            placeholder="Ví dụ: giao giờ hành chính"
          />
        </section>

        <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold text-slate-900">Đơn hàng của bạn</h2>
          <div className="space-y-2 text-sm">
            {items.map((item) => (
              <div key={item.productId} className="flex justify-between gap-3 text-slate-600">
                <span className="truncate">{item.name} × {item.quantity}</span>
                <span>{formatCurrency(item.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="font-semibold">Tổng thanh toán</span>
            <span className="text-xl font-bold text-indigo-700">
              {formatCurrency(subtotal)}
            </span>
          </div>
          <Button type="submit" className="w-full" loading={createOrder.isPending}>
            Xác nhận đặt hàng
          </Button>
          <p className="text-center text-xs text-slate-400">
            Bạn sẽ thanh toán bằng tiền mặt khi nhận hàng.
          </p>
        </aside>
      </form>
    </div>
  );
}
