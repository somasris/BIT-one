import { create } from 'zustand';
import type { AuthUser } from '@bitone/types';
import { setMobileAccessToken } from '../lib/api-client';
import { mobileTokenStorage } from '../lib/token-storage';

interface MobileAuthState {
  user: AuthUser | null;
  isHydrated: boolean;
  setSession: (user: AuthUser, accessToken: string, refreshToken?: string) => Promise<void>;
  setUser: (user: AuthUser | null) => void;
  setHydrated: (hydrated: boolean) => void;
  clearSession: () => Promise<void>;
}

export const useMobileAuthStore = create<MobileAuthState>((set) => ({
  user: null,
  isHydrated: false,
  setSession: async (user, accessToken, refreshToken) => {
    setMobileAccessToken(accessToken);
    if (refreshToken) {
      await mobileTokenStorage.setRefreshToken(refreshToken);
    }
    set({ user, isHydrated: true });
  },
  setUser: (user) => set({ user }),
  setHydrated: (isHydrated) => set({ isHydrated }),
  clearSession: async () => {
    setMobileAccessToken(null);
    await mobileTokenStorage.clearRefreshToken();
    set({ user: null, isHydrated: true });
  },
}));
