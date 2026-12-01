import type { CategoryDTO, ProductDTO } from '@penstore/shared';
import {
  apiDelete,
  apiPatch,
  apiPost,
  apiPut,
  apiUpload,
} from '../api/client';
import type { ProductDetailDTO, UploadResult } from '../types';

export type ProductInput = {
  categoryId: string;
  name: string;
  slug: string;
  description?: string | null;
  price: number;
  stockQuantity: number;
  isActive: boolean;
};

export type CategoryInput = {
  name: string;
  slug: string;
  description?: string | null;
};

export const createProduct = (input: ProductInput) =>
  apiPost<ProductDTO>('/admin/products', input);

export const updateProduct = (id: string, input: Partial<ProductInput>) =>
  apiPut<ProductDTO>(`/admin/products/${encodeURIComponent(id)}`, input);

export const deleteProduct = (id: string) =>
  apiDelete<ProductDTO>(`/admin/products/${encodeURIComponent(id)}`);

export const setStock = (id: string, stockQuantity: number) =>
  apiPatch<ProductDTO>(`/admin/products/${encodeURIComponent(id)}/stock`, {
    stockQuantity,
  });

export const attachImages = (id: string, imageKeys: string[]) =>
  apiPost<ProductDetailDTO>(`/admin/products/${encodeURIComponent(id)}/images`, {
    imageKeys,
  });

export const deleteProductImage = (productId: string, imageId: string) =>
  apiDelete<ProductDetailDTO>(
    `/admin/products/${encodeURIComponent(productId)}/images/${encodeURIComponent(imageId)}`,
  );

export const uploadImage = (file: File) => {
  const formData = new FormData();
  formData.append('file', file);
  return apiUpload<UploadResult>('/admin/uploads', formData);
};

export const createCategory = (input: CategoryInput) =>
  apiPost<CategoryDTO>('/admin/categories', input);

export const updateCategory = (id: string, input: Partial<CategoryInput>) =>
  apiPut<CategoryDTO>(`/admin/categories/${encodeURIComponent(id)}`, input);

export const deleteCategory = (id: string) =>
  apiDelete<CategoryDTO>(`/admin/categories/${encodeURIComponent(id)}`);
