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
import { setWebUnauthorizedHandler } from '../../lib/api-client';
import { useAuthStore } from '../../stores/auth.store';
import { authApi } from './api';

export const authQueryKeys = {
  me: ['auth', 'me'] as const,
  sessions: ['auth', 'sessions'] as const,
};

export function useAuthHydration(): void {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const clearSession = useAuthStore((s) => s.clearSession);

  useEffect(() => {
    setWebUnauthorizedHandler(() => {
      clearSession();
      queryClient.clear();
    });

    let active = true;
    authApi
      .getMe()
      .then((res) => {
        if (!active) return;
        setUser(res.data.user);
        queryClient.setQueryData(authQueryKeys.me, res.data.user);
        setHydrated(true);
      })
      .catch(() => {
        if (!active) return;
        clearSession();
      });

    return () => {
      active = false;
      setWebUnauthorizedHandler(null);
    };
  }, [clearSession, queryClient, setHydrated, setUser]);
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: LoginInput) => authApi.login(input),
    onSuccess: (res) => {
      setSession(res.data.user, res.data.tokens.accessToken);
      queryClient.setQueryData(authQueryKeys.me, res.data.user);
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const setSession = useAuthStore((s) => s.setSession);

  return useMutation({
    mutationFn: (input: RegisterInput) => authApi.register(input),
    onSuccess: (res) => {
      setSession(res.data.user, res.data.tokens.accessToken);
      queryClient.setQueryData(authQueryKeys.me, res.data.user);
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSettled: () => {
      clearSession();
      queryClient.clear();
    },
  });
}

export function useLogoutAllMutation() {
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((s) => s.clearSession);

  return useMutation({
    mutationFn: () => authApi.logoutAll(),
    onSettled: () => {
      clearSession();
      queryClient.clear();
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);

  return useMutation({
    mutationFn: (input: UpdateProfileInput) => authApi.updateMe(input),
    onSuccess: (res) => {
      setUser(res.data.user);
      queryClient.setQueryData(authQueryKeys.me, res.data.user);
    },
  });
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ChangePasswordInput) => authApi.changePassword(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.sessions });
    },
  });
}

export function useForgotPasswordMutation() {
  return useMutation({
    mutationFn: (input: ForgotPasswordInput) => authApi.forgotPassword(input),
  });
}

export function useResetPasswordMutation() {
  return useMutation({
    mutationFn: (input: ResetPasswordInput) => authApi.resetPassword(input),
  });
}

export function useSessionsQuery() {
  const user = useAuthStore((s) => s.user);
  return useQuery({
    queryKey: authQueryKeys.sessions,
    queryFn: async () => (await authApi.listSessions()).data.sessions,
    enabled: Boolean(user),
  });
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => authApi.revokeSession(sessionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: authQueryKeys.sessions });
    },
  });
}
