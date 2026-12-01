import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { ProductImage } from '../../components/ui/ProductImage';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { formatCurrency } from '../../utils/format';
import { useProducts } from '../../hooks/useCatalog';
import { useCategories } from '../../hooks/useCatalog';
import { useDeleteProduct, useSetStock } from '../../hooks/useAdminCatalog';

export function AdminProductsPage() {
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [stockTarget, setStockTarget] = useState<{ id: string; name: string; stock: number } | null>(null);
  const [stockValue, setStockValue] = useState('');

  const products = useProducts({ page, limit: 12, sort: 'newest' });
  const categories = useCategories();
  const remove = useDeleteProduct();
  const setStock = useSetStock();

  const categoryName = (id: string) =>
    categories.data?.find((category) => category.id === id)?.name ?? '—';

  if (products.isLoading) return <LoadingState />;
  if (products.isError) {
    return <ErrorState message={products.error.message} onRetry={() => products.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Quản lý sản phẩm</h1>
          <p className="mt-1 text-sm text-slate-500">
            {products.data?.meta.total ?? 0} sản phẩm trong cửa hàng
          </p>
        </div>
        <Link to="/admin/products/new">
          <Button>Thêm sản phẩm</Button>
        </Link>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-5 py-3">Sản phẩm</th>
              <th className="px-5 py-3">Danh mục</th>
              <th className="px-5 py-3">Giá</th>
              <th className="px-5 py-3">Tồn</th>
              <th className="px-5 py-3">Trạng thái</th>
              <th className="px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {products.data?.items.map((product) => (
              <tr key={product.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3">
                  <div className="flex items-center gap-3">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="h-11 w-11 rounded-lg"
                    />
                    <div>
                      <p className="font-medium text-slate-800">{product.name}</p>
                      <p className="text-xs text-slate-400">/{product.slug}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3 text-slate-600">{categoryName(product.categoryId)}</td>
                <td className="px-5 py-3 font-medium text-slate-800">
                  {formatCurrency(product.price)}
                </td>
                <td className="px-5 py-3">
                  <button
                    onClick={() => {
                      setStockTarget({
                        id: product.id,
                        name: product.name,
                        stock: product.stockQuantity,
                      });
                      setStockValue(String(product.stockQuantity));
                    }}
                    className="rounded-lg bg-slate-100 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-200"
                    title="Nhấn để chỉnh tồn kho"
                  >
                    {product.stockQuantity}
                  </button>
                </td>
                <td className="px-5 py-3">
                  <span className={product.isActive ? 'text-emerald-600' : 'text-slate-400'}>
                    {product.isActive ? 'Đang bán' : 'Ngừng bán'}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-2">
                    <Link to={`/admin/products/${product.id}/edit`}>
                      <Button variant="outline" size="sm">Sửa</Button>
                    </Link>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteId(product.id)}>
                      Xóa
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {products.data && (
        <Pagination meta={products.data.meta} onChange={setPage} />
      )}

      <ConfirmDialog
        open={deleteId !== null}
        title="Ngừng kinh doanh sản phẩm?"
        message="Sản phẩm sẽ bị ẩn khỏi cửa hàng nhưng vẫn giữ lại trong lịch sử đơn hàng."
        confirmLabel="Xóa sản phẩm"
        loading={remove.isPending}
        onClose={() => setDeleteId(null)}
        onConfirm={() =>
          remove.mutate(deleteId!, { onSuccess: () => setDeleteId(null) })
        }
      />

      <Modal
        title="Cập nhật tồn kho"
        open={stockTarget !== null}
        onClose={() => setStockTarget(null)}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setStockTarget(null)}>Hủy</Button>
            <Button
              size="sm"
              loading={setStock.isPending}
              onClick={() => {
                if (!stockTarget) return;
                const value = Number(stockValue);
                if (!Number.isInteger(value) || value < 0) return;
                setStock.mutate(
                  { id: stockTarget.id, quantity: value },
                  { onSuccess: () => setStockTarget(null) },
                );
              }}
            >
              Lưu
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-600">{stockTarget?.name}</p>
        <Input
          label="Số lượng tồn"
          type="number"
          min={0}
          value={stockValue}
          onChange={(event) => setStockValue(event.target.value)}
        />
      </Modal>
    </div>
  );
}
