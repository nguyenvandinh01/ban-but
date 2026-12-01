import type { MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ProductDTO } from '@penstore/shared';
import { Button } from '../ui/Button';
import { ProductImage } from '../ui/ProductImage';
import { PlusIcon } from '../ui/Icons';
import { formatCurrency } from '../../utils/format';
import { useCart } from '../../hooks/useCart';
import { useAuthStore } from '../../stores/auth.store';
import { toast } from '../../stores/toast.store';

export function ProductCard({ product }: { product: ProductDTO }) {
  const navigate = useNavigate();
  const status = useAuthStore((state) => state.status);
  const { add } = useCart();
  const soldOut = product.stockQuantity <= 0 || !product.isActive;

  function handleAdd(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (status !== 'authenticated') {
      toast.info('Vui lòng đăng nhập để thêm vào giỏ hàng');
      navigate('/login', { state: { from: `/products/${product.slug}` } });
      return;
    }
    add.mutate({ productId: product.id, quantity: 1 });
  }

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-slate-50">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          className="h-full w-full transition duration-300 group-hover:scale-105"
        />
        {soldOut && (
          <span className="absolute left-3 top-3 rounded-full bg-slate-900/80 px-2.5 py-1 text-xs font-medium text-white">
            Hết hàng
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-indigo-700">
          {product.name}
        </h3>
        <p className="text-xs text-slate-400">Tồn kho: {product.stockQuantity} cái</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <span className="text-base font-bold text-indigo-700">
            {formatCurrency(product.price)}
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={handleAdd}
            disabled={soldOut || add.isPending}
            aria-label={`Thêm ${product.name} vào giỏ`}
          >
            <PlusIcon className="h-4 w-4" />
            Thêm
          </Button>
        </div>
      </div>
    </Link>
  );
}
