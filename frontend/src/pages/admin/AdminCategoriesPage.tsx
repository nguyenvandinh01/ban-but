import { useState } from 'react';
import type { FormEvent } from 'react';
import type { CategoryDTO } from '@penstore/shared';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Field';
import { Modal, ConfirmDialog } from '../../components/ui/Modal';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { useCategories } from '../../hooks/useCatalog';
import {
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '../../hooks/useAdminCatalog';
import { isNonEmpty, type FormErrors } from '../../utils/validation';

type CategoryForm = { name: string; slug: string; description: string };

export function AdminCategoriesPage() {
  const categories = useCategories();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const remove = useDeleteCategory();

  const [editing, setEditing] = useState<CategoryDTO | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const [form, setForm] = useState<CategoryForm>({ name: '', slug: '', description: '' });
  const [errors, setErrors] = useState<FormErrors>({});

  function openForm(category: CategoryDTO | 'new') {
    setForm(
      category === 'new'
        ? { name: '', slug: '', description: '' }
        : {
            name: category.name,
            slug: category.slug,
            description: category.description ?? '',
          },
    );
    setErrors({});
    setEditing(category);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: FormErrors = {};
    if (!isNonEmpty(form.name)) next.name = 'Vui lòng nhập tên danh mục';
    if (!isNonEmpty(form.slug)) next.slug = 'Vui lòng nhập slug';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim(),
      description: form.description.trim() || null,
    };

    if (editing !== 'new' && editing) {
      update.mutate(
        { id: editing.id, input: payload },
        { onSuccess: () => setEditing(null) },
      );
    } else {
      create.mutate(payload, { onSuccess: () => setEditing(null) });
    }
  }

  if (categories.isLoading) return <LoadingState />;
  if (categories.isError) {
    return <ErrorState message={categories.error.message} onRetry={() => categories.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Quản lý danh mục</h1>
          <p className="mt-1 text-sm text-slate-500">Tổ chức sản phẩm theo nhóm bút</p>
        </div>
        <Button onClick={() => openForm('new')}>Thêm danh mục</Button>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Tên</th>
              <th className="px-5 py-3">Slug</th>
              <th className="px-5 py-3">Số sản phẩm</th>
              <th className="px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {categories.data?.map((category) => (
              <tr key={category.id}>
                <td className="px-5 py-3 font-medium text-slate-800">{category.name}</td>
                <td className="px-5 py-3 text-slate-500">/{category.slug}</td>
                <td className="px-5 py-3">{category.productCount ?? 0}</td>
                <td className="px-5 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => openForm(category)}>Sửa</Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleting(category)}>Xóa</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <Modal
        title={editing === 'new' ? 'Thêm danh mục' : 'Sửa danh mục'}
        open={editing !== null}
        onClose={() => setEditing(null)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Hủy</Button>
            <Button
              size="sm"
              loading={create.isPending || update.isPending}
              form="category-form"
              type="submit"
            >
              Lưu
            </Button>
          </>
        }
      >
        <form id="category-form" onSubmit={submit} className="space-y-4">
          <Input
            label="Tên danh mục"
            value={form.name}
            error={errors.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
          />
          <Input
            label="Slug"
            value={form.slug}
            error={errors.slug}
            onChange={(event) => setForm({ ...form, slug: event.target.value })}
            placeholder="but-gel"
          />
          <Textarea
            label="Mô tả"
            value={form.description}
            onChange={(event) => setForm({ ...form, description: event.target.value })}
          />
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Xóa danh mục?"
        message={
          deleting?.productCount
            ? 'Danh mục này vẫn còn sản phẩm. Hãy chuyển sản phẩm sang danh mục khác trước.'
            : 'Danh mục sẽ bị xóa vĩnh viễn khỏi cửa hàng.'
        }
        confirmLabel="Xóa danh mục"
        loading={remove.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) });
        }}
      />
    </div>
  );
}
