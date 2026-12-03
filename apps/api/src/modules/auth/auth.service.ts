import { randomUUID } from 'node:crypto';
import type { AuthSession, User } from '@prisma/client';
import type { AuthClientType, AuthSessionSummary, AuthUser } from '@bitone/types';
import {
  normalizeEmail,
  type ChangePasswordInput,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type ResetPasswordInput,
  type UpdateProfileInput,
} from '@bitone/shared';
import { getEnv } from '../../config/env.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../errors/app-error.js';
import { createEmailSender } from '../../lib/email.js';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../../lib/password.js';
import { prisma } from '../../lib/prisma.js';
import { generateOpaqueToken, hashToken, signAccessToken } from '../../lib/tokens.js';
import { authRepository } from './auth.repository.js';

export interface SessionMetadata {
  clientType: AuthClientType;
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface IssuedAuthSession {
  user: AuthUser;
  accessToken: string;
  expiresInSeconds: number;
  refreshToken: string;
  refreshMaxAgeDays: number;
}

function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    isActive: user.isActive,
    emailVerifiedAt: user.emailVerifiedAt ? user.emailVerifiedAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function toSessionSummary(session: AuthSession, currentSessionId: string): AuthSessionSummary {
  return {
    id: session.id,
    clientType: session.clientType,
    userAgent: session.userAgent,
    ipAddress: session.ipAddress,
    lastUsedAt: session.lastUsedAt.toISOString(),
    createdAt: session.createdAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    isCurrent: session.id === currentSessionId,
  };
}

function computeRefreshExpiry(now: Date, days: number): Date {
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
}

export const authService = {
  async register(input: RegisterInput, meta: SessionMetadata): Promise<IssuedAuthSession> {
    const email = normalizeEmail(input.email);
    const existing = await authRepository.findUserByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const env = getEnv();
    const now = new Date();
    const refreshToken = generateOpaqueToken();
    const tokenHash = hashToken(refreshToken);
    const familyId = randomUUID();
    const expiresAt = computeRefreshExpiry(now, env.REFRESH_TOKEN_TTL_DAYS);

    const { user, session } = await prisma.$transaction(async (tx) => {
      const createdUser = await authRepository.createUser(
        {
          email,
          displayName: input.displayName,
          passwordHash,
        },
        tx,
      );

      const createdSession = await authRepository.createSession(
        {
          userId: createdUser.id,
          familyId,
          tokenHash,
          clientType: meta.clientType,
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
          expiresAt,
        },
        tx,
      );

      return { user: createdUser, session: createdSession };
    });

    const { accessToken, expiresInSeconds } = await signAccessToken({
      userId: user.id,
      sessionId: session.id,
      email: user.email,
    });

    return {
      user: toAuthUser(user),
      accessToken,
      expiresInSeconds,
      refreshToken,
      refreshMaxAgeDays: env.REFRESH_TOKEN_TTL_DAYS,
    };
  },

  async login(input: LoginInput, meta: SessionMetadata): Promise<IssuedAuthSession> {
    const email = normalizeEmail(input.email);
    const user = await authRepository.findUserByEmail(email);
    if (!user) {
      await verifyDummyPassword(input.password);
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (!user.isActive) {
      throw new ForbiddenError('Account is disabled');
    }

    const env = getEnv();
    const now = new Date();
    const refreshToken = generateOpaqueToken();
    const tokenHash = hashToken(refreshToken);
    const familyId = randomUUID();
    const expiresAt = computeRefreshExpiry(now, env.REFRESH_TOKEN_TTL_DAYS);

    const session = await authRepository.createSession({
      userId: user.id,
      familyId,
      tokenHash,
      clientType: meta.clientType,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
      expiresAt,
    });

    const { accessToken, expiresInSeconds } = await signAccessToken({
      userId: user.id,
      sessionId: session.id,
      email: user.email,
    });

    return {
      user: toAuthUser(user),
      accessToken,
      expiresInSeconds,
      refreshToken,
      refreshMaxAgeDays: env.REFRESH_TOKEN_TTL_DAYS,
    };
  },

  async refresh(refreshToken: string, meta: SessionMetadata): Promise<IssuedAuthSession> {
    const tokenHash = hashToken(refreshToken);
    const env = getEnv();
    const now = new Date();

    const rotationResult = await prisma.$transaction(async (tx) => {
      const existing = await authRepository.findSessionByTokenHash(tokenHash, tx);
      if (!existing) {
        return { status: 'invalid' as const };
      }

      if (!existing.user.isActive) {
        return { status: 'disabled' as const };
      }

      if (existing.expiresAt <= now) {
        return { status: 'expired' as const };
      }

      // Atomic consumption guarantees at most one concurrent request can rotate this token.
      const consumed = await authRepository.consumeActiveSession(existing.id, now, tx);
      if (!consumed) {
        // Refresh-token reuse detected: revoke the entire token family immediately.
        await authRepository.revokeSessionFamily(existing.familyId, now, tx);
        return { status: 'reused' as const };
      }

      const nextRefreshToken = generateOpaqueToken();
      const nextTokenHash = hashToken(nextRefreshToken);
      const nextExpiresAt = computeRefreshExpiry(now, env.REFRESH_TOKEN_TTL_DAYS);

      const nextSession = await authRepository.createSession(
        {
          userId: existing.userId,
          familyId: existing.familyId,
          tokenHash: nextTokenHash,
          clientType: meta.clientType,
          userAgent: meta.userAgent ?? existing.userAgent,
          ipAddress: meta.ipAddress ?? existing.ipAddress,
          expiresAt: nextExpiresAt,
        },
        tx,
      );

      await authRepository.setSessionReplacedBy(existing.id, nextSession.id, tx);

      return {
        status: 'rotated' as const,
        user: existing.user,
        session: nextSession,
        refreshToken: nextRefreshToken,
      };
    });

    if (rotationResult.status === 'disabled') {
      throw new ForbiddenError('Account is disabled');
    }

    if (rotationResult.status !== 'rotated') {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const { accessToken, expiresInSeconds } = await signAccessToken({
      userId: rotationResult.user.id,
      sessionId: rotationResult.session.id,
      email: rotationResult.user.email,
    });

    return {
      user: toAuthUser(rotationResult.user),
      accessToken,
      expiresInSeconds,
      refreshToken: rotationResult.refreshToken,
      refreshMaxAgeDays: env.REFRESH_TOKEN_TTL_DAYS,
    };
  },

  async logout(options: { refreshToken?: string; sessionId?: string }): Promise<void> {
    const now = new Date();
    if (options.refreshToken) {
      const existing = await authRepository.findSessionByTokenHash(hashToken(options.refreshToken));
      if (existing) {
        await authRepository.revokeSessionById(existing.id, now);
      }
      return;
    }

    if (options.sessionId) {
      await authRepository.revokeSessionById(options.sessionId, now);
    }
  },

  async logoutAll(userId: string): Promise<void> {
    await authRepository.revokeAllUserSessions(userId, new Date());
  },

  async getMe(userId: string): Promise<AuthUser> {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }
    return toAuthUser(user);
  },

  async updateMe(userId: string, input: UpdateProfileInput): Promise<AuthUser> {
    const user = await authRepository.updateUserDisplayName(userId, input.displayName);
    return toAuthUser(user);
  },

  async changePassword(
    userId: string,
    currentSessionId: string,
    input: ChangePasswordInput,
  ): Promise<void> {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const valid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = await hashPassword(input.newPassword);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await authRepository.updateUserPasswordHash(userId, newHash, tx);
      await authRepository.revokeAllUserSessions(userId, now, currentSessionId, tx);
    });
  },

  async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    const email = normalizeEmail(input.email);
    const user = await authRepository.findUserByEmail(email);
    if (!user || !user.isActive) {
      return;
    }

    const env = getEnv();
    const now = new Date();
    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(now.getTime() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

    await prisma.$transaction(async (tx) => {
      await authRepository.invalidatePendingPasswordResetTokens(user.id, now, tx);
      await authRepository.createPasswordResetToken(
        {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
        tx,
      );
    });

    const resetUrl = `${env.WEB_APP_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const emailSender = createEmailSender();
    await emailSender.sendPasswordResetEmail({
      to: user.email,
      displayName: user.displayName,
      resetUrl,
      expiresInMinutes: env.PASSWORD_RESET_TTL_MINUTES,
    });
  },

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    const tokenHash = hashToken(input.token);
    const now = new Date();
    const newHash = await hashPassword(input.newPassword);

    const ok = await prisma.$transaction(async (tx) => {
      const resetRecord = await authRepository.findPasswordResetTokenByHash(tokenHash, tx);
      if (!resetRecord || !resetRecord.user.isActive) {
        return false;
      }

      const consumed = await authRepository.consumePasswordResetToken(resetRecord.id, now, tx);
      if (!consumed) {
        return false;
      }

      await authRepository.updateUserPasswordHash(resetRecord.userId, newHash, tx);
      await authRepository.revokeAllUserSessions(resetRecord.userId, now, undefined, tx);
      return true;
    });

    if (!ok) {
      throw new BadRequestError('Password reset token is invalid or has expired');
    }
  },

  async listSessions(userId: string, currentSessionId: string): Promise<AuthSessionSummary[]> {
    const sessions = await authRepository.listActiveUserSessions(userId, new Date());
    return sessions.map((session) => toSessionSummary(session, currentSessionId));
  },

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const session = await authRepository.findSessionById(sessionId);
    if (!session) {
      throw new NotFoundError('Session not found');
    }
    if (session.userId !== userId) {
      throw new ForbiddenError('Cannot revoke a session owned by another user');
    }

    await authRepository.revokeSessionById(sessionId, new Date());
  },
};
