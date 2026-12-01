import type { Paginated, UserDTO } from '@penstore/shared';
import { apiGet, apiPatch } from '../api/client';
import { toQueryString } from '../api/query';
import type { AdminUserDTO } from '../types';

export const updateProfile = (input: { fullName?: string; phone?: string | null }) =>
  apiPatch<UserDTO>('/users/me', input);

export const getAdminUsers = (params: { page?: number; limit?: number } = {}) =>
  apiGet<Paginated<AdminUserDTO>>(`/admin/users${toQueryString({ ...params })}`);

export const updateUser = (
  id: string,
  input: { fullName?: string; phone?: string | null; role?: 'customer' | 'admin' },
) => apiPatch<UserDTO>(`/admin/users/${encodeURIComponent(id)}`, input);

export const lockUser = (id: string) =>
  apiPatch<UserDTO>(`/admin/users/${encodeURIComponent(id)}/lock`);

export const unlockUser = (id: string) =>
  apiPatch<UserDTO>(`/admin/users/${encodeURIComponent(id)}/unlock`);
