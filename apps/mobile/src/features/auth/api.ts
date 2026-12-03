import type {
  ChangePasswordInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from '@bitone/shared';
import type {
  ApiSuccessResponse,
  AuthMeResponse,
  AuthSessionResponse,
  AuthSessionsResponse,
  MessageResponse,
} from '@bitone/types';
import { apiRequest } from '../../lib/api-client';

export const mobileAuthApi = {
  register(input: RegisterInput) {
    return apiRequest<ApiSuccessResponse<AuthSessionResponse>>('/api/v1/auth/register', {
      method: 'POST',
      body: input,
      skipAuthRefresh: true,
    });
  },

  login(input: LoginInput) {
    return apiRequest<ApiSuccessResponse<AuthSessionResponse>>('/api/v1/auth/login', {
      method: 'POST',
      body: input,
      skipAuthRefresh: true,
    });
  },

  logout(refreshToken?: string | null) {
    return apiRequest<ApiSuccessResponse<MessageResponse>>('/api/v1/auth/logout', {
      method: 'POST',
      body: refreshToken ? { refreshToken } : {},
      skipAuthRefresh: true,
    });
  },

  logoutAll() {
    return apiRequest<ApiSuccessResponse<MessageResponse>>('/api/v1/auth/logout-all', {
      method: 'POST',
      body: {},
    });
  },

  getMe() {
    return apiRequest<ApiSuccessResponse<AuthMeResponse>>('/api/v1/auth/me', {
      method: 'GET',
    });
  },

  updateMe(input: UpdateProfileInput) {
    return apiRequest<ApiSuccessResponse<AuthMeResponse>>('/api/v1/auth/me', {
      method: 'PATCH',
      body: input,
    });
  },

  changePassword(input: ChangePasswordInput) {
    return apiRequest<ApiSuccessResponse<MessageResponse>>('/api/v1/auth/change-password', {
      method: 'POST',
      body: input,
    });
  },

  forgotPassword(input: ForgotPasswordInput) {
    return apiRequest<ApiSuccessResponse<MessageResponse>>('/api/v1/auth/forgot-password', {
      method: 'POST',
      body: input,
      skipAuthRefresh: true,
    });
  },

  resetPassword(input: ResetPasswordInput) {
    return apiRequest<ApiSuccessResponse<MessageResponse>>('/api/v1/auth/reset-password', {
      method: 'POST',
      body: input,
      skipAuthRefresh: true,
    });
  },

  listSessions() {
    return apiRequest<ApiSuccessResponse<AuthSessionsResponse>>('/api/v1/auth/sessions', {
      method: 'GET',
    });
  },

  revokeSession(sessionId: string) {
    return apiRequest<ApiSuccessResponse<MessageResponse>>(`/api/v1/auth/sessions/${sessionId}`, {
      method: 'DELETE',
    });
  },
};
