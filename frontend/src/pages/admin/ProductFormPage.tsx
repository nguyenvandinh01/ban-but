import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Field';
import { ConfirmDialog } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { isNonEmpty, type FormErrors } from '../../utils/validation';
import { useCategories, useProduct, useProducts } from '../../hooks/useCatalog';
import {
  useAttachImages,
  useCreateProduct,
  useDeleteProductImage,
  useUpdateProduct,
  useUploadImage,
} from '../../hooks/useAdminCatalog';

type FormState = {
  name: string;
  slug: string;
  categoryId: string;
  description: string;
  price: string;
  stockQuantity: string;
  isActive: boolean;
};

const emptyForm: FormState = {
  name: '',
  slug: '',
  categoryId: '',
  description: '',
  price: '',
  stockQuantity: '0',
  isActive: true,
};

const makeSlug = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const categories = useCategories();
  const catalog = useProducts({ limit: 48, sort: 'newest' });
  const existing = isEdit ? catalog.data?.items.find((item) => item.id === id) : undefined;
  const detail = useProduct(existing?.slug);

  const create = useCreateProduct();
  const update = useUpdateProduct();
  const upload = useUploadImage();
  const attach = useAttachImages();
  const removeImage = useDeleteProductImage();

  const [form, setForm] = useState<FormState>(() =>
    existing
      ? {
          name: existing.name,
          slug: existing.slug,
          categoryId: existing.categoryId,
          description: existing.description ?? '',
          price: String(existing.price),
          stockQuantity: String(existing.stockQuantity),
          isActive: existing.isActive,
        }
      : { ...emptyForm, categoryId: categories.data?.[0]?.id ?? '' },
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [imageToDelete, setImageToDelete] = useState<string | null>(null);

  // Dữ liệu danh mục/sản phẩm về sau (async) → điền vào form một lần.
  useEffect(() => {
    if (existing) {
      setForm({
        name: existing.name,
        slug: existing.slug,
        categoryId: existing.categoryId,
        description: existing.description ?? '',
        price: String(existing.price),
        stockQuantity: String(existing.stockQuantity),
        isActive: existing.isActive,
      });
    } else if (categories.data?.length) {
      setForm((current) =>
        current.categoryId ? current : { ...current, categoryId: categories.data![0]!.id },
      );
    }
  }, [existing?.id, categories.data]);

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  }

  function validate(): boolean {
    const next: FormErrors = {};
    if (!isNonEmpty(form.name)) next.name = 'Vui lòng nhập tên sản phẩm';
    if (!isNonEmpty(form.slug)) next.slug = 'Vui lòng nhập slug';
    if (!form.categoryId) next.categoryId = 'Vui lòng chọn danh mục';
    if (!Number.isInteger(Number(form.price)) || Number(form.price) < 0) {
      next.price = 'Giá phải là số nguyên không âm';
    }
    if (!Number.isInteger(Number(form.stockQuantity)) || Number(form.stockQuantity) < 0) {
      next.stockQuantity = 'Tồn kho phải là số nguyên không âm';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      slug: form.slug,
      categoryId: form.categoryId,
      description: form.description.trim() || null,
      price: Number(form.price),
      stockQuantity: Number(form.stockQuantity),
      isActive: form.isActive,
    };

    if (isEdit && id) {
      update.mutate(
        { id, input: payload },
        { onSuccess: () => navigate('/admin/products') },
      );
    } else {
      create.mutate(payload, {
        onSuccess: (product) => navigate(`/admin/products/${product.id}/edit`),
      });
    }
  }

  function handleUpload(file: File | undefined) {
    if (!file || !id) return;
    upload.mutate(file, {
      onSuccess: (result) => attach.mutate({ id, keys: [result.key] }),
    });
  }

  if (catalog.isLoading || categories.isLoading) return <LoadingState />;
  if (isEdit && !existing) {
    return (
      <ErrorState
        message="Không tìm thấy sản phẩm cần chỉnh sửa."
        onRetry={() => catalog.refetch()}
      />
    );
  }

  const images = detail.data?.images ?? [];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">
            {isEdit ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isEdit ? 'Cập nhật thông tin và hình ảnh sản phẩm' : 'Điền thông tin để tạo sản phẩm mới'}
          </p>
        </div>
        <Link to="/admin/products" className="text-sm text-indigo-600 hover:underline">
          Quay lại
        </Link>
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Tên sản phẩm"
            value={form.name}
            error={errors.name}
            onChange={(event) => {
              const value = event.target.value;
              setForm((current) => ({
                ...current,
                name: value,
                slug: isEdit ? current.slug : makeSlug(value),
              }));
            }}
          />
          <Input
            label="Slug (URL)"
            value={form.slug}
            error={errors.slug}
            onChange={(event) => setField('slug', event.target.value)}
          />
        </div>

        <Select
          label="Danh mục"
          value={form.categoryId}
          error={errors.categoryId}
          onChange={(event) => setField('categoryId', event.target.value)}
          options={[
            { value: '', label: 'Chọn danh mục' },
            ...(categories.data ?? []).map((category) => ({
              value: category.id,
              label: category.name,
            })),
          ]}
        />

        <Textarea
          label="Mô tả"
          value={form.description}
          onChange={(event) => setField('description', event.target.value)}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Giá (VNĐ)"
            type="number"
            min={0}
            value={form.price}
            error={errors.price}
            onChange={(event) => setField('price', event.target.value)}
          />
          <Input
            label="Tồn kho"
            type="number"
            min={0}
            value={form.stockQuantity}
            error={errors.stockQuantity}
            onChange={(event) => setField('stockQuantity', event.target.value)}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) => setField('isActive', event.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Đang kinh doanh (hiển thị trên cửa hàng)
        </label>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <Link to="/admin/products"><Button type="button" variant="outline">Hủy</Button></Link>
          <Button type="submit" loading={create.isPending || update.isPending}>
            {isEdit ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
          </Button>
        </div>
      </form>

      {isEdit && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Hình ảnh sản phẩm</h2>
          <p className="text-xs text-slate-500">
            Tối đa 5 ảnh · JPEG/PNG/WebP · mỗi ảnh ≤ 2MB.
          </p>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => handleUpload(event.target.files?.[0])}
            disabled={upload.isPending || attach.isPending || images.length >= 5}
            className="block w-full text-sm text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-4 file:py-2 file:text-indigo-700"
          />
          <div className="flex flex-wrap gap-3">
            {images.map((image) => (
              <div key={image.id} className="relative">
                <img src={image.url} alt="" className="h-24 w-24 rounded-lg object-cover" />
                <button
                  onClick={() => setImageToDelete(image.id)}
                  className="absolute -right-2 -top-2 rounded-full bg-red-600 px-2 py-0.5 text-xs text-white"
                  aria-label="Xóa ảnh"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
          {images.length === 0 && (
            <p className="text-sm text-slate-400">Chưa có ảnh. Hãy upload ảnh đầu tiên.</p>
          )}
        </section>
      )}

      <ConfirmDialog
        open={imageToDelete !== null}
        title="Xóa ảnh này?"
        message="Ảnh sẽ bị xóa khỏi sản phẩm và khỏi bộ lưu trữ R2."
        confirmLabel="Xóa ảnh"
        loading={removeImage.isPending}
        onClose={() => setImageToDelete(null)}
        onConfirm={() => {
          if (!id || !imageToDelete) return;
          removeImage.mutate(
            { productId: id, imageId: imageToDelete },
            { onSuccess: () => setImageToDelete(null) },
          );
        }}
      />
    </div>
  );
}
