import type { Request, Response } from 'express';
import { createApiSuccessResponse } from '@bitone/shared';
import type {
  AuthClientType,
  AuthMeResponse,
  AuthSessionResponse,
  AuthSessionsResponse,
  MessageResponse,
} from '@bitone/types';
import { UnauthorizedError } from '../../errors/app-error.js';
import {
  clearAuthCookies,
  getCookieValue,
  REFRESH_TOKEN_COOKIE,
  setAuthCookies,
} from '../../lib/cookies.js';
import { authService, type IssuedAuthSession } from './auth.service.js';

function resolveClientType(req: Request): AuthClientType {
  const header = req.headers['x-client-platform'];
  if (typeof header === 'string' && header.toLowerCase() === 'mobile') {
    return 'mobile';
  }
  return 'web';
}

function getRequestMetadata(req: Request) {
  return {
    clientType: resolveClientType(req),
    userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : null,
    ipAddress: req.ip ?? null,
  };
}

function buildSessionPayload(
  issued: IssuedAuthSession,
  clientType: AuthClientType,
): AuthSessionResponse {
  return {
    user: issued.user,
    tokens: {
      accessToken: issued.accessToken,
      expiresInSeconds: issued.expiresInSeconds,
      ...(clientType === 'mobile' ? { refreshToken: issued.refreshToken } : {}),
    },
  };
}

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    const meta = getRequestMetadata(req);
    const issued = await authService.register(req.body, meta);

    if (meta.clientType === 'web') {
      setAuthCookies(res, {
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        accessMaxAgeSeconds: issued.expiresInSeconds,
        refreshMaxAgeDays: issued.refreshMaxAgeDays,
      });
    }

    res
      .status(201)
      .json(createApiSuccessResponse(buildSessionPayload(issued, meta.clientType), req.requestId));
  },

  async login(req: Request, res: Response): Promise<void> {
    const meta = getRequestMetadata(req);
    const issued = await authService.login(req.body, meta);

    if (meta.clientType === 'web') {
      setAuthCookies(res, {
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        accessMaxAgeSeconds: issued.expiresInSeconds,
        refreshMaxAgeDays: issued.refreshMaxAgeDays,
      });
    }

    res
      .status(200)
      .json(createApiSuccessResponse(buildSessionPayload(issued, meta.clientType), req.requestId));
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const meta = getRequestMetadata(req);
    const bodyToken =
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
    const cookieToken = getCookieValue(req, REFRESH_TOKEN_COOKIE);
    const refreshToken = bodyToken ?? cookieToken;

    if (!refreshToken) {
      throw new UnauthorizedError('Refresh token is required');
    }

    const issued = await authService.refresh(refreshToken, meta);

    if (meta.clientType === 'web') {
      setAuthCookies(res, {
        accessToken: issued.accessToken,
        refreshToken: issued.refreshToken,
        accessMaxAgeSeconds: issued.expiresInSeconds,
        refreshMaxAgeDays: issued.refreshMaxAgeDays,
      });
    }

    res
      .status(200)
      .json(createApiSuccessResponse(buildSessionPayload(issued, meta.clientType), req.requestId));
  },

  async logout(req: Request, res: Response): Promise<void> {
    const bodyToken =
      typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : undefined;
    const cookieToken = getCookieValue(req, REFRESH_TOKEN_COOKIE);

    await authService.logout({
      refreshToken: bodyToken ?? cookieToken,
      sessionId: req.auth?.sessionId,
    });

    clearAuthCookies(res);

    const payload: MessageResponse = { message: 'Signed out successfully' };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async logoutAll(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    await authService.logoutAll(req.auth.userId);
    clearAuthCookies(res);

    const payload: MessageResponse = { message: 'All sessions revoked successfully' };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async getMe(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const user = await authService.getMe(req.auth.userId);
    const payload: AuthMeResponse = { user };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async updateMe(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const user = await authService.updateMe(req.auth.userId, req.body);
    const payload: AuthMeResponse = { user };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async changePassword(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    await authService.changePassword(req.auth.userId, req.auth.sessionId, req.body);
    const payload: MessageResponse = { message: 'Password updated successfully' };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async forgotPassword(req: Request, res: Response): Promise<void> {
    await authService.forgotPassword(req.body);
    const payload: MessageResponse = {
      message: 'If an account with that email exists, a password reset link has been sent.',
    };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async resetPassword(req: Request, res: Response): Promise<void> {
    await authService.resetPassword(req.body);
    clearAuthCookies(res);

    const payload: MessageResponse = {
      message: 'Password has been reset successfully. Please sign in with your new password.',
    };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async listSessions(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const sessions = await authService.listSessions(req.auth.userId, req.auth.sessionId);
    const payload: AuthSessionsResponse = { sessions };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },

  async revokeSession(req: Request, res: Response): Promise<void> {
    if (!req.auth) {
      throw new UnauthorizedError();
    }

    const sessionId = typeof req.params.id === 'string' ? req.params.id : undefined;
    if (!sessionId) {
      throw new UnauthorizedError('Session ID is required');
    }

    await authService.revokeSession(req.auth.userId, sessionId);
    const payload: MessageResponse = { message: 'Session revoked successfully' };
    res.status(200).json(createApiSuccessResponse(payload, req.requestId));
  },
};
