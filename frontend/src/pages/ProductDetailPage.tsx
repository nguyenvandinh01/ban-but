import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { MinusIcon, PlusIcon, PenIcon } from '../components/ui/Icons';
import { ProductGrid } from '../components/product/ProductGrid';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useProduct, useProducts } from '../hooks/useCatalog';
import { useCart } from '../hooks/useCart';
import { useAuthStore } from '../stores/auth.store';
import { toast } from '../stores/toast.store';
import { formatCurrency } from '../utils/format';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const status = useAuthStore((state) => state.status);
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);

  const product = useProduct(slug);
  const related = useProducts({ limit: 4, sort: 'newest' });
  const { add } = useCart();

  if (product.isLoading) return <LoadingState label="Đang tải sản phẩm..." />;
  if (product.isError || !product.data) {
    return (
      <ErrorState
        message={product.error?.message ?? 'Không tìm thấy sản phẩm'}
        onRetry={() => product.refetch()}
      />
    );
  }

  const item = product.data;
  const images = item.images.length > 0 ? item.images : [];
  const maxQuantity = Math.max(1, item.stockQuantity);
  const soldOut = item.stockQuantity <= 0 || !item.isActive;

  function handleAdd() {
    if (status !== 'authenticated') {
      toast.info('Vui lòng đăng nhập để thêm vào giỏ hàng');
      navigate('/login', { state: { from: `/products/${item.slug}` } });
      return;
    }
    add.mutate(
      { productId: item.id, quantity },
      { onSuccess: () => toast.success(`Đã thêm ${quantity} ${item.name} vào giỏ`) },
    );
  }

  return (
    <div className="space-y-12">
      <nav className="text-sm text-slate-500">
        <Link to="/" className="hover:text-indigo-600">Trang chủ</Link>
        <span className="mx-2">/</span>
        <Link to="/products" className="hover:text-indigo-600">Sản phẩm</Link>
        <span className="mx-2">/</span>
        <span className="text-slate-700">{item.name}</span>
      </nav>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {images[activeImage] ? (
              <img
                src={images[activeImage].url}
                alt={item.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-gradient-to-br from-indigo-50 to-amber-50 text-indigo-300">
                <PenIcon className="h-24 w-24" />
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  onClick={() => setActiveImage(index)}
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                    index === activeImage ? 'border-indigo-600' : 'border-transparent'
                  }`}
                >
                  <img src={image.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">{item.name}</h1>
            <p className="mt-2 text-3xl font-bold text-indigo-700">
              {formatCurrency(item.price)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
              {soldOut ? 'Hết hàng' : `Còn ${item.stockQuantity} cái`}
            </span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
              Thanh toán COD
            </span>
          </div>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-slate-800">Mô tả</h2>
            <p className="text-sm leading-relaxed text-slate-600">
              {item.description ?? 'Sản phẩm đang được cập nhật mô tả.'}
            </p>
          </div>

          <div className="flex items-center gap-4 border-t border-slate-100 pt-5">
            <div className="flex items-center rounded-xl border border-slate-200">
              <button
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                disabled={quantity <= 1}
                className="p-3 text-slate-500 disabled:opacity-30"
                aria-label="Giảm số lượng"
              >
                <MinusIcon className="h-4 w-4" />
              </button>
              <span className="w-10 text-center font-semibold">{quantity}</span>
              <button
                onClick={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                disabled={quantity >= maxQuantity}
                className="p-3 text-slate-500 disabled:opacity-30"
                aria-label="Tăng số lượng"
              >
                <PlusIcon className="h-4 w-4" />
              </button>
            </div>
            <Button
              className="flex-1"
              onClick={handleAdd}
              disabled={soldOut || add.isPending}
              loading={add.isPending}
            >
              Thêm vào giỏ hàng
            </Button>
          </div>
          <Link
            to="/cart"
            className="block text-center text-sm text-slate-500 hover:text-indigo-600"
          >
            Xem giỏ hàng
          </Link>
        </div>
      </section>

      <section>
        <h2 className="mb-5 text-2xl font-bold text-slate-900">Có thể bạn cũng thích</h2>
        {related.isLoading ? (
          <LoadingState />
        ) : (
          <ProductGrid
            products={(related.data?.items ?? []).filter((product) => product.id !== item.id)}
            emptyTitle="Chưa có sản phẩm gợi ý"
          />
        )}
      </section>
    </div>
  );
}
