import type { PaginationMeta } from '@penstore/shared';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons';

export function Pagination({
  meta,
  onChange,
}: {
  meta: PaginationMeta;
  onChange: (page: number) => void;
}) {
  if (meta.totalPages <= 1) return null;

  const pages: number[] = [];
  const from = Math.max(1, meta.page - 2);
  const to = Math.min(meta.totalPages, from + 4);
  for (let page = from; page <= to; page += 1) pages.push(page);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Phân trang">
      <button
        onClick={() => onChange(meta.page - 1)}
        disabled={meta.page <= 1}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50"
      >
        <ChevronLeftIcon className="h-4 w-4" /> Trước
      </button>
      {pages.map((page) => (
        <button
          key={page}
          onClick={() => onChange(page)}
          aria-current={page === meta.page ? 'page' : undefined}
          className={`h-9 w-9 rounded-lg text-sm font-medium ${
            page === meta.page
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          {page}
        </button>
      ))}
      <button
        onClick={() => onChange(meta.page + 1)}
        disabled={meta.page >= meta.totalPages}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 disabled:opacity-40 hover:bg-slate-50"
      >
        Sau <ChevronRightIcon className="h-4 w-4" />
      </button>
    </nav>
  );
}
