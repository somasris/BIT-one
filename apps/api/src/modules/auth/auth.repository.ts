import type { AuthSession, PasswordResetToken, Prisma, User } from '@prisma/client';
import { normalizeEmail } from '@bitone/shared';
import { prisma } from '../../lib/prisma.js';

type DbClient = Prisma.TransactionClient | typeof prisma;

export interface CreateUserParams {
  email: string;
  displayName: string;
  passwordHash: string;
}

export interface CreateSessionParams {
  userId: string;
  familyId: string;
  tokenHash: string;
  clientType: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  expiresAt: Date;
}

export const authRepository = {
  findUserByEmail(email: string, db: DbClient = prisma): Promise<User | null> {
    return db.user.findUnique({ where: { email: normalizeEmail(email) } });
  },

  findUserById(id: string, db: DbClient = prisma): Promise<User | null> {
    return db.user.findUnique({ where: { id } });
  },

  createUser(params: CreateUserParams, db: DbClient = prisma): Promise<User> {
    return db.user.create({
      data: {
        email: normalizeEmail(params.email),
        displayName: params.displayName,
        passwordHash: params.passwordHash,
      },
    });
  },

  updateUserDisplayName(id: string, displayName: string, db: DbClient = prisma): Promise<User> {
    return db.user.update({
      where: { id },
      data: { displayName },
    });
  },

  updateUserPasswordHash(id: string, passwordHash: string, db: DbClient = prisma): Promise<User> {
    return db.user.update({
      where: { id },
      data: { passwordHash },
    });
  },

  createSession(params: CreateSessionParams, db: DbClient = prisma): Promise<AuthSession> {
    return db.authSession.create({
      data: {
        userId: params.userId,
        familyId: params.familyId,
        tokenHash: params.tokenHash,
        clientType: params.clientType,
        userAgent: params.userAgent ?? null,
        ipAddress: params.ipAddress ?? null,
        expiresAt: params.expiresAt,
      },
    });
  },

  findSessionByTokenHash(
    tokenHash: string,
    db: DbClient = prisma,
  ): Promise<(AuthSession & { user: User }) | null> {
    return db.authSession.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  findSessionById(id: string, db: DbClient = prisma): Promise<AuthSession | null> {
    return db.authSession.findUnique({ where: { id } });
  },

  async consumeActiveSession(
    sessionId: string,
    now: Date,
    db: DbClient = prisma,
  ): Promise<boolean> {
    const result = await db.authSession.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
        lastUsedAt: now,
      },
    });
    return result.count === 1;
  },

  setSessionReplacedBy(
    sessionId: string,
    replacedBySessionId: string,
    db: DbClient = prisma,
  ): Promise<AuthSession> {
    return db.authSession.update({
      where: { id: sessionId },
      data: { replacedBySessionId },
    });
  },

  revokeSessionFamily(familyId: string, now: Date, db: DbClient = prisma) {
    return db.authSession.updateMany({
      where: {
        familyId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  },

  revokeSessionById(sessionId: string, now: Date, db: DbClient = prisma) {
    return db.authSession.updateMany({
      where: {
        id: sessionId,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  },

  revokeAllUserSessions(
    userId: string,
    now: Date,
    exceptSessionId?: string,
    db: DbClient = prisma,
  ) {
    return db.authSession.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
      },
      data: {
        revokedAt: now,
      },
    });
  },

  listActiveUserSessions(userId: string, now: Date, db: DbClient = prisma): Promise<AuthSession[]> {
    return db.authSession.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { lastUsedAt: 'desc' },
    });
  },

  invalidatePendingPasswordResetTokens(userId: string, now: Date, db: DbClient = prisma) {
    return db.passwordResetToken.updateMany({
      where: {
        userId,
        usedAt: null,
      },
      data: {
        usedAt: now,
      },
    });
  },

  createPasswordResetToken(
    params: { userId: string; tokenHash: string; expiresAt: Date },
    db: DbClient = prisma,
  ): Promise<PasswordResetToken> {
    return db.passwordResetToken.create({
      data: {
        userId: params.userId,
        tokenHash: params.tokenHash,
        expiresAt: params.expiresAt,
      },
    });
  },

  findPasswordResetTokenByHash(
    tokenHash: string,
    db: DbClient = prisma,
  ): Promise<(PasswordResetToken & { user: User }) | null> {
    return db.passwordResetToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
  },

  async consumePasswordResetToken(
    tokenId: string,
    now: Date,
    db: DbClient = prisma,
  ): Promise<boolean> {
    const result = await db.passwordResetToken.updateMany({
      where: {
        id: tokenId,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        usedAt: now,
      },
    });
    return result.count === 1;
  },
};
