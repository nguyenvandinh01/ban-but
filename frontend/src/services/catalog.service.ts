import type {
  CategoryDTO,
  Paginated,
  ProductDTO,
  ProductQuery,
} from '@penstore/shared';
import { apiGet } from '../api/client';
import { toQueryString } from '../api/query';
import type { ProductDetailDTO } from '../types';

export const getProducts = (query: ProductQuery = {}) =>
  apiGet<Paginated<ProductDTO>>(`/products${toQueryString({ ...query })}`);

export const getProductBySlug = (slug: string) =>
  apiGet<ProductDetailDTO>(`/products/${encodeURIComponent(slug)}`);

export const getCategories = () => apiGet<CategoryDTO[]>('/categories');
