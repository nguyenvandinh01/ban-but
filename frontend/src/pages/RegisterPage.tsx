import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { useRegister } from '../hooks/useAuth';
import { isEmail, isNonEmpty, isPhone, type FormErrors } from '../utils/validation';

export function RegisterPage() {
  const navigate = useNavigate();
  const register = useRegister();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<FormErrors>({});

  function setField(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: FormErrors = {};
    if (!isNonEmpty(form.fullName)) next.fullName = 'Vui lòng nhập họ tên';
    if (!isEmail(form.email)) next.email = 'Email không hợp lệ';
    if (!isPhone(form.phone)) next.phone = 'Số điện thoại không hợp lệ';
    if (form.password.length < 8) next.password = 'Mật khẩu tối thiểu 8 ký tự';
    if (form.password !== form.confirm) next.confirm = 'Mật khẩu xác nhận không khớp';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    register.mutate(
      {
        email: form.email,
        password: form.password,
        fullName: form.fullName,
        phone: form.phone,
      },
      { onSuccess: () => navigate('/account', { replace: true }) },
    );
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Tạo tài khoản</h1>
        <p className="mt-1 text-sm text-slate-500">Đăng ký để đặt hàng và theo dõi đơn của bạn</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Input
            label="Họ và tên"
            value={form.fullName}
            error={errors.fullName}
            onChange={(event) => setField('fullName', event.target.value)}
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            error={errors.email}
            onChange={(event) => setField('email', event.target.value)}
          />
          <Input
            label="Số điện thoại"
            value={form.phone}
            error={errors.phone}
            onChange={(event) => setField('phone', event.target.value)}
          />
          <Input
            label="Mật khẩu"
            type="password"
            value={form.password}
            error={errors.password}
            hint="Tối thiểu 8 ký tự"
            onChange={(event) => setField('password', event.target.value)}
          />
          <Input
            label="Xác nhận mật khẩu"
            type="password"
            value={form.confirm}
            error={errors.confirm}
            onChange={(event) => setField('confirm', event.target.value)}
          />
          <Button type="submit" className="w-full" loading={register.isPending}>
            Đăng ký
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
