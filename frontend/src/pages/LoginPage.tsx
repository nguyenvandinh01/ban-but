import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { useLogin } from '../hooks/useAuth';
import { isEmail, isNonEmpty, type FormErrors } from '../utils/validation';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState<FormErrors>({});

  const from = (location.state as { from?: string } | null)?.from ?? '/account';

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: FormErrors = {};
    if (!isEmail(form.email)) next.email = 'Email không hợp lệ';
    if (!isNonEmpty(form.password)) next.password = 'Vui lòng nhập mật khẩu';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    login.mutate(form, {
      onSuccess: (user) => navigate(user.role === 'admin' && from === '/account' ? '/admin' : from, { replace: true }),
    });
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Đăng nhập</h1>
        <p className="mt-1 text-sm text-slate-500">Chào mừng bạn quay lại PenStore</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <Input
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            error={errors.email}
            onChange={(event) => {
              setForm({ ...form, email: event.target.value });
              setErrors({ ...errors, email: '' });
            }}
            placeholder="ban@email.com"
          />
          <Input
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            value={form.password}
            error={errors.password}
            onChange={(event) => {
              setForm({ ...form, password: event.target.value });
              setErrors({ ...errors, password: '' });
            }}
            placeholder="••••••••"
          />
          <Button type="submit" className="w-full" loading={login.isPending}>
            Đăng nhập
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
