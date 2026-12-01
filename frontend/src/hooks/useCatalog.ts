import { useQuery } from '@tanstack/react-query';
import type { ProductQuery } from '@penstore/shared';
import {
  getCategories,
  getProductBySlug,
  getProducts,
} from '../services/catalog.service';

export function useProducts(query: ProductQuery = {}) {
  return useQuery({
    queryKey: ['products', query],
    queryFn: () => getProducts(query),
  });
}

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['product', slug],
    queryFn: () => getProductBySlug(slug!),
    enabled: Boolean(slug),
  });
}

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: getCategories,
    staleTime: 5 * 60_000,
  });
}
