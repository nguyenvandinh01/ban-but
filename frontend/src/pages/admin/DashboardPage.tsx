import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/order/StatusBadge';
import { BoxIcon, ClipboardIcon, TagIcon, UsersIcon } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/States';
import { formatCurrency, formatDate, formatNumber } from '../../utils/format';
import { useCategories, useProducts } from '../../hooks/useCatalog';
import { useAdminOrders } from '../../hooks/useOrders';
import { useAdminUsers } from '../../hooks/useUsers';

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: typeof BoxIcon;
  tone: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <span className={`flex h-12 w-12 items-center justify-center rounded-xl ${tone}`}>
        <Icon />
      </span>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const products = useProducts({ limit: 1 });
  const categories = useCategories();
  const orders = useAdminOrders({ page: 1, limit: 5 });
  const users = useAdminUsers({ page: 1, limit: 1 });

  const totalOrders = orders.data?.meta.total ?? 0;
  const pendingOrders = Number(
    orders.data?.items.filter((order) => order.status === 'pending').length ?? 0,
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Tổng quan</h1>
        <p className="mt-1 text-sm text-slate-500">Tình hình hoạt động của PenStore</p>
      </div>

      {products.isLoading || orders.isLoading ? (
        <LoadingState />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Sản phẩm"
            value={formatNumber(products.data?.meta.total ?? 0)}
            icon={BoxIcon}
            tone="bg-indigo-50 text-indigo-600"
          />
          <StatCard
            label="Danh mục"
            value={formatNumber(categories.data?.length ?? 0)}
            icon={TagIcon}
            tone="bg-amber-50 text-amber-600"
          />
          <StatCard
            label="Tổng đơn hàng"
            value={formatNumber(totalOrders)}
            icon={ClipboardIcon}
            tone="bg-emerald-50 text-emerald-600"
          />
          <StatCard
            label="Người dùng"
            value={formatNumber(users.data?.meta.total ?? 0)}
            icon={UsersIcon}
            tone="bg-sky-50 text-sky-600"
          />
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Đơn hàng gần đây</h2>
            <p className="text-xs text-slate-500">
              {pendingOrders} đơn đang chờ xác nhận trong trang hiện tại
            </p>
          </div>
          <Link to="/admin/orders" className="text-sm font-medium text-indigo-600 hover:underline">
            Xem tất cả
          </Link>
        </div>

        {orders.data?.items.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="py-2">Mã đơn</th>
                  <th className="py-2">Ngày đặt</th>
                  <th className="py-2">Tổng tiền</th>
                  <th className="py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.data.items.map((order) => (
                  <tr key={order.id} className="text-slate-700">
                    <td className="py-3 font-mono text-xs">{order.id.slice(0, 8)}</td>
                    <td className="py-3">{formatDate(order.createdAt)}</td>
                    <td className="py-3 font-medium">{formatCurrency(order.totalAmount)}</td>
                    <td className="py-3"><StatusBadge status={order.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">Chưa có đơn hàng nào.</p>
        )}
      </section>
    </div>
  );
}
