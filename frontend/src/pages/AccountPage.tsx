import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { UserDTO } from '@penstore/shared';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { useAuthStore } from '../stores/auth.store';
import { toast } from '../stores/toast.store';
import { useLogout } from '../hooks/useAuth';
import { updateProfile } from '../services/user.service';
import { errorMessage } from '../utils/errors';
import { isNonEmpty, isPhone, type FormErrors } from '../utils/validation';

export function AccountPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useLogout();

  const [form, setForm] = useState({
    fullName: user?.fullName ?? '',
    phone: user?.phone ?? '',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  const update = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated: UserDTO) => {
      setUser(updated);
      queryClient.setQueryData(['auth', 'me'], updated);
      toast.success('Cập nhật thông tin thành công');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: FormErrors = {};
    if (!isNonEmpty(form.fullName)) next.fullName = 'Vui lòng nhập họ tên';
    if (form.phone && !isPhone(form.phone)) next.phone = 'Số điện thoại không hợp lệ';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    update.mutate({
      fullName: form.fullName,
      phone: form.phone || null,
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Tài khoản của tôi</h1>
        <p className="mt-1 text-sm text-slate-500">Quản lý thông tin cá nhân và đơn hàng</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Thông tin cá nhân</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-800">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-500">Quyền</dt>
              <dd className="font-medium text-slate-800">
                {user?.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
              </dd>
            </div>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to="/orders"><Button variant="outline" size="sm">Đơn hàng của tôi</Button></Link>
            <Link to="/cart"><Button variant="outline" size="sm">Giỏ hàng</Button></Link>
            {user?.role === 'admin' && (
              <Link to="/admin"><Button variant="outline" size="sm">Trang quản trị</Button></Link>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Cập nhật thông tin</h2>
          <form onSubmit={submit} className="mt-4 space-y-4">
            <Input
              label="Họ và tên"
              value={form.fullName}
              error={errors.fullName}
              onChange={(event) => {
                setForm({ ...form, fullName: event.target.value });
                setErrors({ ...errors, fullName: '' });
              }}
            />
            <Input
              label="Số điện thoại"
              value={form.phone}
              error={errors.phone}
              onChange={(event) => {
                setForm({ ...form, phone: event.target.value });
                setErrors({ ...errors, phone: '' });
              }}
            />
            <Button type="submit" loading={update.isPending}>Lưu thay đổi</Button>
          </form>
        </section>
      </div>

      <Button
        variant="ghost"
        onClick={() => {
          logout.mutate();
          navigate('/');
        }}
      >
        Đăng xuất khỏi PenStore
      </Button>
    </div>
  );
}
