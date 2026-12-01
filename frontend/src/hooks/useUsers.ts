import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getAdminUsers,
  lockUser,
  unlockUser,
  updateUser,
} from '../services/user.service';
import { toast } from '../stores/toast.store';
import { errorMessage } from '../utils/errors';

export function useAdminUsers(params: { page?: number; limit?: number } = {}) {
  return useQuery({
    queryKey: ['users', 'admin', params],
    queryFn: () => getAdminUsers(params),
  });
}

function useUserAction(
  action: (id: string) => Promise<unknown>,
  successMessage: string,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success(successMessage);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export function useLockUser() {
  return useUserAction(lockUser, 'Đã khóa tài khoản');
}

export function useUnlockUser() {
  return useUserAction(unlockUser, 'Đã mở khóa tài khoản');
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      role,
    }: {
      id: string;
      role: 'customer' | 'admin';
    }) => updateUser(id, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      toast.success('Cập nhật quyền thành công');
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
