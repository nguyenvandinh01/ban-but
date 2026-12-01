import type { SortOption } from '@penstore/shared';
import { useSearchParams } from 'react-router-dom';
import { ProductFilters, type FilterValues } from '../components/product/ProductFilters';
import { ProductGrid } from '../components/product/ProductGrid';
import { Pagination } from '../components/ui/Pagination';
import { ErrorState, LoadingState } from '../components/ui/States';
import { useProducts } from '../hooks/useCatalog';

export function ProductsPage() {
  const [params, setParams] = useSearchParams();

  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const category = params.get('category') ?? '';
  const sort = (params.get('sort') ?? 'newest') as SortOption;
  const minPrice = params.get('minPrice') ?? '';
  const maxPrice = params.get('maxPrice') ?? '';

  const { data, isLoading, isError, error, refetch } = useProducts({
    page,
    limit: 12,
    category: category || undefined,
    sort,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
  });

  function update(next: Partial<FilterValues> & { page?: number }) {
    const updated = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === '' || value === undefined || value === null) updated.delete(key);
      else updated.set(key, String(value));
    }
    if (!('page' in next)) updated.delete('page');
    setParams(updated, { replace: true });
  }

  const filters: FilterValues = { category, sort, minPrice, maxPrice };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Tất cả sản phẩm</h1>
        <p className="mt-1 text-sm text-slate-500">
          {data ? `${data.meta.total} sản phẩm đang kinh doanh` : 'Đang tải danh sách...'}
        </p>
      </div>

      <ProductFilters values={filters} onChange={update} />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : (
        <>
          <ProductGrid products={data?.items ?? []} />
          {data && <Pagination meta={data.meta} onChange={(next) => update({ page: next })} />}
        </>
      )}
    </div>
  );
}
