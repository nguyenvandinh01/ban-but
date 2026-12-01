import { create } from 'zustand';
import type { UserDTO } from '@penstore/shared';

export type AuthStatus = 'loading' | 'authenticated' | 'guest';

type AuthState = {
  user: UserDTO | null;
  status: AuthStatus;
  setUser: (user: UserDTO | null) => void;
  setStatus: (status: AuthStatus) => void;
  clear: () => void;
};

/** Trạng thái phiên đăng nhập (cookie JWT nằm ở trình duyệt, không lưu ở store). */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  status: 'loading',
  setUser: (user) => set({ user }),
  setStatus: (status) => set({ status }),
  clear: () => set({ user: null, status: 'guest' }),
}));
