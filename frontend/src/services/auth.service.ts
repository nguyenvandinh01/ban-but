import type { UserDTO } from '@penstore/shared';
import { apiGet, apiPost } from '../api/client';
import type { AuthInput, RegisterInput } from '../types';

export const getMe = () => apiGet<UserDTO>('/auth/me');

export const login = (input: AuthInput) => apiPost<UserDTO>('/auth/login', input);

export const register = (input: RegisterInput) =>
  apiPost<UserDTO>('/auth/register', input);

export const logout = () => apiPost<Record<string, never>>('/auth/logout');
