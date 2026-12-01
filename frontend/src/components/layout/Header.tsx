import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { CartIcon, MenuIcon, SearchIcon, UserIcon, XIcon } from '../ui/Icons';
import { useAuthStore } from '../../stores/auth.store';
import { useCartStore } from '../../stores/cart.store';
import { useLogout } from '../../hooks/useAuth';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
  }`;

export function Header() {
  const navigate = useNavigate();
  const [keyword, setKeyword] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const { user, status } = useAuthStore();
  const itemCount = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0),
  );
  const logout = useLogout();

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    const query = keyword.trim();
    navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
    setMenuOpen(false);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5">
        <Link to="/" className="flex items-center gap-2 font-bold tracking-tight text-slate-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            P
          </span>
          PenStore
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" className={navClass} end>Trang chủ</NavLink>
          <NavLink to="/products" className={navClass}>Sản phẩm</NavLink>
          <NavLink to="/search" className={navClass}>Tìm kiếm</NavLink>
          {status === 'authenticated' && user?.role === 'admin' && (
            <NavLink to="/admin" className={navClass}>Quản trị</NavLink>
          )}
        </nav>

        <form onSubmit={handleSearch} className="ml-auto hidden max-w-xs flex-1 sm:block">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tìm bút bạn yêu thích..."
              className="w-full rounded-full border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-400 focus:bg-white"
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1 sm:ml-0">
          <Link
            to="/cart"
            className="relative rounded-lg p-2 text-slate-600 hover:bg-slate-100"
            aria-label="Giỏ hàng"
          >
            <CartIcon />
            {itemCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                {itemCount}
              </span>
            )}
          </Link>

          {status === 'authenticated' ? (
            <div className="relative">
              <button
                onClick={() => setAccountOpen((value) => !value)}
                className="flex items-center gap-2 rounded-lg p-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                <UserIcon className="h-5 w-5" />
                <span className="hidden max-w-24 truncate lg:inline">{user?.fullName}</span>
              </button>
              {accountOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                  <Link to="/account" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">Tài khoản</Link>
                  <Link to="/orders" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">Đơn hàng của tôi</Link>
                  {user?.role === 'admin' && (
                    <Link to="/admin" onClick={() => setAccountOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50">Trang quản trị</Link>
                  )}
                  <button
                    onClick={() => {
                      setAccountOpen(false);
                      logout.mutate();
                      navigate('/');
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login">
              <Button size="sm" variant="outline">Đăng nhập</Button>
            </Link>
          )}

          <button
            onClick={() => setMenuOpen((value) => !value)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
            aria-label="Mở menu"
          >
            {menuOpen ? <XIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-100 bg-white px-4 py-3 md:hidden">
          <form onSubmit={handleSearch} className="mb-3 sm:hidden">
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tìm kiếm sản phẩm..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </form>
          <nav className="flex flex-col gap-1">
            <NavLink to="/" onClick={() => setMenuOpen(false)} className={navClass} end>Trang chủ</NavLink>
            <NavLink to="/products" onClick={() => setMenuOpen(false)} className={navClass}>Sản phẩm</NavLink>
            <NavLink to="/search" onClick={() => setMenuOpen(false)} className={navClass}>Tìm kiếm</NavLink>
            <NavLink to="/cart" onClick={() => setMenuOpen(false)} className={navClass}>Giỏ hàng</NavLink>
          </nav>
        </div>
      )}
    </header>
  );
}
