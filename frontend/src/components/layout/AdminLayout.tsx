import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BoxIcon, ClipboardIcon, HomeIcon, TagIcon, UsersIcon } from '../ui/Icons';
import { useAuthStore } from '../../stores/auth.store';
import { useLogout } from '../../hooks/useAuth';

const links = [
  { to: '/admin', label: 'Tổng quan', icon: HomeIcon, end: true },
  { to: '/admin/products', label: 'Sản phẩm', icon: BoxIcon, end: false },
  { to: '/admin/categories', label: 'Danh mục', icon: TagIcon, end: false },
  { to: '/admin/orders', label: 'Đơn hàng', icon: ClipboardIcon, end: false },
  { to: '/admin/users', label: 'Người dùng', icon: UsersIcon, end: false },
];

export function AdminLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      <aside className="border-b border-slate-200 bg-white lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-5 py-5">
          <Link to="/" className="text-lg font-bold text-slate-900">
            PenStore <span className="text-xs font-medium text-indigo-600">Admin</span>
          </Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-3 lg:pb-0">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
          <div className="ml-auto flex gap-2 px-2 py-2 lg:mt-6 lg:block lg:border-t lg:pt-4">
            <Link to="/" className="rounded-lg px-3 py-2 text-sm text-slate-500 hover:bg-slate-100">
              Về cửa hàng
            </Link>
            <button
              onClick={() => {
                logout.mutate();
                navigate('/');
              }}
              className="rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50"
            >
              Đăng xuất
            </button>
            <p className="hidden px-3 pt-2 text-xs text-slate-400 lg:block">{user?.email}</p>
          </div>
        </nav>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-8 lg:px-10">
        <Outlet />
      </main>
    </div>
  );
}
