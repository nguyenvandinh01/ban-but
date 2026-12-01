import type { SortOption } from '@penstore/shared';
import { Input, Select } from '../ui/Field';
import { useCategories } from '../../hooks/useCatalog';

export type FilterValues = {
  category: string;
  sort: SortOption;
  minPrice: string;
  maxPrice: string;
};

export function ProductFilters({
  values,
  onChange,
}: {
  values: FilterValues;
  onChange: (next: Partial<FilterValues>) => void;
}) {
  const { data: categories = [] } = useCategories();

  return (
    <div className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
      <Select
        label="Danh mục"
        value={values.category}
        onChange={(event) => onChange({ category: event.target.value })}
        options={[
          { value: '', label: 'Tất cả danh mục' },
          ...categories.map((category) => ({
            value: category.slug,
            label: category.name,
          })),
        ]}
      />
      <Select
        label="Sắp xếp"
        value={values.sort}
        onChange={(event) => onChange({ sort: event.target.value as SortOption })}
        options={[
          { value: 'newest', label: 'Mới nhất' },
          { value: 'price_asc', label: 'Giá tăng dần' },
          { value: 'price_desc', label: 'Giá giảm dần' },
          { value: 'name', label: 'Tên A–Z' },
        ]}
      />
      <Input
        label="Giá từ (VNĐ)"
        type="number"
        min={0}
        value={values.minPrice}
        placeholder="0"
        onChange={(event) => onChange({ minPrice: event.target.value })}
      />
      <Input
        label="Giá đến (VNĐ)"
        type="number"
        min={0}
        value={values.maxPrice}
        placeholder="Không giới hạn"
        onChange={(event) => onChange({ maxPrice: event.target.value })}
      />
    </div>
  );
}
