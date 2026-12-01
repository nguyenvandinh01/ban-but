import { Link } from 'react-router-dom';
import { PenIcon } from '../ui/Icons';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <PenIcon className="h-4 w-4" />
            </span>
            PenStore
          </div>
          <p className="mt-3 text-sm text-slate-500">
            Cửa hàng bút trực tuyến — lựa chọn tinh tế cho từng nét chữ.
          </p>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800">Khám phá</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500">
            <Link to="/products" className="hover:text-indigo-600">Tất cả sản phẩm</Link>
            <Link to="/search" className="hover:text-indigo-600">Tìm kiếm</Link>
            <Link to="/cart" className="hover:text-indigo-600">Giỏ hàng</Link>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800">Hỗ trợ</p>
          <p className="mt-3 text-sm text-slate-500">Thanh toán khi nhận hàng (COD).</p>
          <p className="text-sm text-slate-500">Liên hệ: support@penstore.local</p>
        </div>
      </div>
      <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} PenStore · Đồ án tốt nghiệp
      </div>
    </footer>
  );
}
