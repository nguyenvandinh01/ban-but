import { Link } from 'react-router-dom';
import { ArrowRightIcon, PenIcon, SearchIcon } from '../components/ui/Icons';
import { ProductGrid } from '../components/product/ProductGrid';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useCategories, useProducts } from '../hooks/useCatalog';

export function HomePage() {
  const categories = useCategories();
  const featured = useProducts({ limit: 8, sort: 'newest' });
  const heroImage = import.meta.env.VITE_HERO_IMAGE_URL;

  return (
    <div className="space-y-14">
      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-sky-600 px-6 py-14 text-white shadow-lg sm:px-12 sm:py-20">
        {heroImage && (
          <>
            <div
              className="absolute inset-0 -z-20 bg-cover bg-center"
              style={{ backgroundImage: `url("${heroImage}")` }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 -z-10 bg-gradient-to-r from-indigo-950/95 via-indigo-800/85 to-sky-700/70"
              aria-hidden="true"
            />
          </>
        )}
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium">
            <PenIcon className="h-4 w-4" /> Nét chữ — dấu ấn riêng
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight sm:text-5xl">
            Chọn cây bút <span className="text-amber-300">phù hợp</span> với từng ý tưởng
          </h1>
          <p className="mt-4 text-base text-indigo-100">
            Bút bi, bút gel, bút dạ, bút máy và phụ kiện — tất cả trong một cửa hàng nhỏ gọn,
            dễ tìm, dễ đặt.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              to="/products"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              Khám phá sản phẩm <ArrowRightIcon className="h-4 w-4" />
            </Link>
            <Link
              to="/search"
              className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold hover:bg-white/10"
            >
              <SearchIcon className="h-4 w-4" /> Tìm kiếm nhanh
            </Link>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex items-end justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Danh mục bút</h2>
            <p className="mt-1 text-sm text-slate-500">Chọn theo phong cách viết của bạn</p>
          </div>
        </div>
        {categories.isLoading ? (
          <LoadingState label="Đang tải danh mục..." />
        ) : categories.isError ? (
          <ErrorState message={categories.error.message} onRetry={() => categories.refetch()} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.data?.map((category) => (
              <Link
                key={category.id}
                to={`/products?category=${encodeURIComponent(category.slug)}`}
                className="rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <PenIcon />
                </span>
                <p className="mt-3 text-sm font-semibold text-slate-800">{category.name}</p>
                <p className="text-xs text-slate-400">{category.productCount ?? 0} sản phẩm</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Sản phẩm nổi bật</h2>
            <p className="mt-1 text-sm text-slate-500">Cập nhật mới nhất từ cửa hàng</p>
          </div>
          <Link to="/products" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
            Xem tất cả <ArrowRightIcon className="h-4 w-4" />
          </Link>
        </div>
        {featured.isLoading ? (
          <LoadingState />
        ) : featured.isError ? (
          <ErrorState message={featured.error.message} onRetry={() => featured.refetch()} />
        ) : (
          <ProductGrid products={featured.data?.items ?? []} />
        )}
      </section>
    </div>
  );
}
