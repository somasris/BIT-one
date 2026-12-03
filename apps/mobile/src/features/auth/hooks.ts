import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '@bitone/shared';
import { setMobileUnauthorizedHandler } from '../../lib/api-client';
import { mobileTokenStorage } from '../../lib/token-storage';
import { useMobileAuthStore } from '../../stores/auth.store';
import { mobileAuthApi } from './api';

export const mobileAuthQueryKeys = {
  me: ['mobile', 'auth', 'me'] as const,
  sessions: ['mobile', 'auth', 'sessions'] as const,
};

export function useMobileAuthHydration(): void {
  const queryClient = useQueryClient();
  const setUser = useMobileAuthStore((s) => s.setUser);
  const setHydrated = useMobileAuthStore((s) => s.setHydrated);
  const clearSession = useMobileAuthStore((s) => s.clearSession);

  useEffect(() => {
    setMobileUnauthorizedHandler(() => {
      void clearSession();
      queryClient.clear();
    });

    let active = true;

    (async () => {
      try {
        const storedRefresh = await mobileTokenStorage.getRefreshToken();
        if (!storedRefresh) {
          if (active) setHydrated(true);
          return;
        }

        const res = await mobileAuthApi.getMe();
        if (!active) return;
        setUser(res.data.user);
        queryClient.setQueryData(mobileAuthQueryKeys.me, res.data.user);
        setHydrated(true);
      } catch {
        // Safely fall back to unauthenticated stack even if backend is unreachable.
        if (!active) return;
        setUser(null);
        setHydrated(true);
      }
    })();

    return () => {
      active = false;
      setMobileUnauthorizedHandler(null);
    };
  }, [clearSession, queryClient, setHydrated, setUser]);
}

export function useMobileLoginMutation() {
  const queryClient = useQueryClient();
  const setSession = useMobileAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: LoginInput) => mobileAuthApi.login(input),
    onSuccess: async (res) => {
      await setSession(res.data.user, res.data.tokens.accessToken, res.data.tokens.refreshToken);
      queryClient.setQueryData(mobileAuthQueryKeys.me, res.data.user);
    },
  });
}

export function useMobileRegisterMutation() {
  const queryClient = useQueryClient();
  const setSession = useMobileAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: RegisterInput) => mobileAuthApi.register(input),
    onSuccess: async (res) => {
      await setSession(res.data.user, res.data.tokens.accessToken, res.data.tokens.refreshToken);
      queryClient.setQueryData(mobileAuthQueryKeys.me, res.data.user);
    },
  });
}

export function useMobileLogoutMutation() {
  const queryClient = useQueryClient();
  const clearSession = useMobileAuthStore((s) => s.clearSession);

  return useMutation({
    mutationFn: async () => {
      const refreshToken = await mobileTokenStorage.getRefreshToken();
      return mobileAuthApi.logout(refreshToken);
    },
    onSettled: async () => {
      await clearSession();
      queryClient.clear();
    },
  });
}

export function useMobileLogoutAllMutation() {
  const queryClient = useQueryClient();
  const clearSession = useMobileAuthStore((s) => s.clearSession);

  return useMutation({
    mutationFn: () => mobileAuthApi.logoutAll(),
    onSettled: async () => {
      await clearSession();
      queryClient.clear();
    },
  });
}

export function useMobileUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const setUser = useMobileAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (input: UpdateProfileInput) => mobileAuthApi.updateMe(input),
    onSuccess: (res) => {
      setUser(res.data.user);
      queryClient.setQueryData(mobileAuthQueryKeys.me, res.data.user);
    },
  });
}

export function useMobileChangePasswordMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ChangePasswordInput) => mobileAuthApi.changePassword(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileAuthQueryKeys.sessions });
    },
  });
}

export function useMobileForgotPasswordMutation() {
  return useMutation({
    mutationFn: (input: ForgotPasswordInput) => mobileAuthApi.forgotPassword(input),
  });
}

export function useMobileResetPasswordMutation() {
  return useMutation({
    mutationFn: (input: ResetPasswordInput) => mobileAuthApi.resetPassword(input),
  });
}

export function useMobileSessionsQuery() {
  const user = useMobileAuthStore((s) => s.user);
  return useQuery({
    queryKey: mobileAuthQueryKeys.sessions,
    queryFn: async () => (await mobileAuthApi.listSessions()).data.sessions,
    enabled: Boolean(user),
  });
}

export function useMobileRevokeSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => mobileAuthApi.revokeSession(sessionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mobileAuthQueryKeys.sessions });
    },
  });
}
