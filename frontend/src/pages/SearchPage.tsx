import { useState } from 'react';
import type { FormEvent } from 'react';
import type { SortOption } from '@penstore/shared';
import { useSearchParams } from 'react-router-dom';
import { ProductFilters, type FilterValues } from '../components/product/ProductFilters';
import { ProductGrid } from '../components/product/ProductGrid';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { ErrorState, LoadingState } from '../components/ui/States';
import { SearchIcon } from '../components/ui/Icons';
import { useProducts } from '../hooks/useCatalog';

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [keyword, setKeyword] = useState(params.get('q') ?? '');

  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);
  const category = params.get('category') ?? '';
  const sort = (params.get('sort') ?? 'newest') as SortOption;
  const minPrice = params.get('minPrice') ?? '';
  const maxPrice = params.get('maxPrice') ?? '';

  const { data, isLoading, isError, error, refetch } = useProducts({
    page,
    limit: 12,
    q: q || undefined,
    category: category || undefined,
    sort,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    if (keyword.trim()) next.set('q', keyword.trim());
    else next.delete('q');
    next.delete('page');
    setParams(next);
  }

  function update(next: Partial<FilterValues>) {
    const updated = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (value === '' || value === undefined) updated.delete(key);
      else updated.set(key, String(value));
    }
    updated.delete('page');
    setParams(updated, { replace: true });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Tìm kiếm sản phẩm</h1>
        <p className="mt-1 text-sm text-slate-500">
          {q ? `Kết quả cho “${q}”` : 'Nhập từ khóa để tìm bút bạn cần'}
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder="Ví dụ: bút gel, Parker, bút dạ..."
            className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </div>
        <Button type="submit">Tìm kiếm</Button>
      </form>

      <ProductFilters
        values={{ category, sort, minPrice, maxPrice }}
        onChange={update}
      />

      {isLoading ? (
        <LoadingState />
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : (
        <>
          <p className="text-sm text-slate-500">
            Tìm thấy {data?.meta.total ?? 0} sản phẩm
          </p>
          <ProductGrid products={data?.items ?? []} />
          {data && (
            <Pagination
              meta={data.meta}
              onChange={(nextPage) => {
                const updated = new URLSearchParams(params);
                updated.set('page', String(nextPage));
                setParams(updated);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
