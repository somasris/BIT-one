import { create } from 'zustand';
import type { AuthUser } from '@bitone/types';
import { setWebAccessToken } from '../lib/api-client';

interface AuthState {
  user: AuthUser | null;
  isHydrated: boolean;
  setSession: (user: AuthUser, accessToken: string | null) => void;
  setUser: (user: AuthUser | null) => void;
  setHydrated: (hydrated: boolean) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isHydrated: false,
  setSession: (user, accessToken) => {
    setWebAccessToken(accessToken);
    set({ user, isHydrated: true });
  },
  setUser: (user) => set({ user }),
  setHydrated: (isHydrated) => set({ isHydrated }),
  clearSession: () => {
    setWebAccessToken(null);
    set({ user: null, isHydrated: true });
  },
}));
