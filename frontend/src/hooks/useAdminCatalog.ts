import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ProductDTO } from '@penstore/shared';
import {
  attachImages,
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  deleteProductImage,
  setStock,
  updateCategory,
  updateProduct,
  uploadImage,
  type CategoryInput,
  type ProductInput,
} from '../services/admin.service';
import type { UploadResult } from '../types';
import { toast } from '../stores/toast.store';
import { errorMessage } from '../utils/errors';

function useCatalogMutation<TVariables, TResult = unknown>(
  action: (variables: TVariables) => Promise<TResult>,
  message: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      // Admin đổi giá/tồn có thể làm giỏ hàng đang hiển thị bị lỗi thời.
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      toast.success(message);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export const useCreateProduct = () =>
  useCatalogMutation<ProductInput, ProductDTO>(createProduct, 'Tạo sản phẩm thành công');

export const useUpdateProduct = () =>
  useCatalogMutation<{ id: string; input: Partial<ProductInput> }, ProductDTO>(
    ({ id, input }) => updateProduct(id, input),
    'Cập nhật sản phẩm thành công',
  );

export const useDeleteProduct = () =>
  useCatalogMutation<string, ProductDTO>(deleteProduct, 'Đã ngừng kinh doanh sản phẩm');

export const useSetStock = () =>
  useCatalogMutation<{ id: string; quantity: number }, ProductDTO>(
    ({ id, quantity }) => setStock(id, quantity),
    'Cập nhật tồn kho thành công',
  );

export const useUploadImage = () =>
  useCatalogMutation<File, UploadResult>(uploadImage, 'Upload ảnh thành công');

export const useAttachImages = () =>
  useCatalogMutation<{ id: string; keys: string[] }>(
    ({ id, keys }) => attachImages(id, keys),
    'Đã gắn ảnh vào sản phẩm',
  );

export const useDeleteProductImage = () =>
  useCatalogMutation<{ productId: string; imageId: string }>(
    ({ productId, imageId }) => deleteProductImage(productId, imageId),
    'Đã xóa ảnh',
  );

export const useCreateCategory = () =>
  useCatalogMutation<CategoryInput>(createCategory, 'Tạo danh mục thành công');

export const useUpdateCategory = () =>
  useCatalogMutation<{ id: string; input: Partial<CategoryInput> }>(
    ({ id, input }) => updateCategory(id, input),
    'Cập nhật danh mục thành công',
  );

export const useDeleteCategory = () =>
  useCatalogMutation<string>(deleteCategory, 'Đã xóa danh mục');
