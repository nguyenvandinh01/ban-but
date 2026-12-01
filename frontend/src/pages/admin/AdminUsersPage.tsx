import { useState } from 'react';
import type { AdminUserDTO } from '../../types';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { ErrorState, LoadingState } from '../../components/ui/States';
import { formatDate } from '../../utils/format';
import { useAdminUsers, useLockUser, useUnlockUser, useUpdateUserRole } from '../../hooks/useUsers';

export function AdminUsersPage() {
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminUserDTO | null>(null);
  const [role, setRole] = useState<'customer' | 'admin'>('customer');

  const users = useAdminUsers({ page, limit: 10 });
  const lock = useLockUser();
  const unlock = useUnlockUser();
  const updateRole = useUpdateUserRole();

  if (users.isLoading) return <LoadingState />;
  if (users.isError) {
    return <ErrorState message={users.error.message} onRetry={() => users.refetch()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Quản lý người dùng</h1>
        <p className="mt-1 text-sm text-slate-500">
          {users.data?.meta.total ?? 0} tài khoản đăng ký
        </p>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase text-slate-400">
            <tr>
              <th className="px-5 py-3">Họ tên</th>
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Quyền</th>
              <th className="px-5 py-3">Trạng thái</th>
              <th className="px-5 py-3">Ngày tham gia</th>
              <th className="px-5 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.data?.items.map((user) => (
              <tr key={user.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-800">{user.fullName}</td>
                <td className="px-5 py-3 text-slate-600">{user.email}</td>
                <td className="px-5 py-3">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                    {user.role === 'admin' ? 'Quản trị viên' : 'Khách hàng'}
                  </span>
                </td>
                <td className="px-5 py-3">
                  <span className={user.isLocked ? 'text-red-600' : 'text-emerald-600'}>
                    {user.isLocked ? 'Bị khóa' : 'Hoạt động'}
                  </span>
                </td>
                <td className="px-5 py-3 text-slate-500">{formatDate(user.createdAt)}</td>
                <td className="px-5 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditing(user);
                        setRole(user.role);
                      }}
                    >
                      Sửa quyền
                    </Button>
                    {user.isLocked ? (
                      <Button
                        size="sm"
                        loading={unlock.isPending}
                        onClick={() => unlock.mutate(user.id)}
                      >
                        Mở khóa
                      </Button>
                    ) : (
                      <Button
                        variant="danger"
                        size="sm"
                        loading={lock.isPending}
                        onClick={() => lock.mutate(user.id)}
                      >
                        Khóa
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {users.data && <Pagination meta={users.data.meta} onChange={setPage} />}

      <Modal
        title="Cập nhật quyền người dùng"
        open={editing !== null}
        onClose={() => setEditing(null)}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditing(null)}>Hủy</Button>
            <Button
              size="sm"
              loading={updateRole.isPending}
              onClick={() => {
                if (!editing) return;
                updateRole.mutate(
                  { id: editing.id, role },
                  { onSuccess: () => setEditing(null) },
                );
              }}
            >
              Lưu
            </Button>
          </>
        }
      >
        <p className="mb-4 text-sm text-slate-600">{editing?.email}</p>
        <label className="block space-y-2 text-sm">
          <span className="font-medium text-slate-700">Quyền truy cập</span>
          <select
            value={role}
            onChange={(event) => setRole(event.target.value as 'customer' | 'admin')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm"
          >
            <option value="customer">Khách hàng</option>
            <option value="admin">Quản trị viên</option>
          </select>
        </label>
      </Modal>
    </div>
  );
}
