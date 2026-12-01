import type { ProductDTO } from '@penstore/shared';
import { EmptyState } from '../ui/States';
import { ProductCard } from './ProductCard';

export function ProductGrid({
  products,
  emptyTitle = 'Chưa có sản phẩm',
  emptyDescription = 'Hãy thay đổi bộ lọc hoặc quay lại sau.',
}: {
  products: ProductDTO[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (products.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
