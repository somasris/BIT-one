import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../errors/app-error.js';
import { ACCESS_TOKEN_COOKIE, getCookieValue } from '../lib/cookies.js';
import { prisma } from '../lib/prisma.js';
import { verifyAccessToken } from '../lib/tokens.js';

function extractAccessToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return getCookieValue(req, ACCESS_TOKEN_COOKIE);
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractAccessToken(req);
  if (!token) {
    throw new UnauthorizedError('Authentication required');
  }

  const identity = await verifyAccessToken(token);

  const session = await prisma.authSession.findUnique({
    where: { id: identity.sessionId },
    select: {
      id: true,
      userId: true,
      revokedAt: true,
      expiresAt: true,
      user: {
        select: {
          isActive: true,
        },
      },
    },
  });

  if (
    !session ||
    session.userId !== identity.userId ||
    session.revokedAt !== null ||
    session.expiresAt <= new Date() ||
    !session.user.isActive
  ) {
    throw new UnauthorizedError('Session is invalid or has been revoked');
  }

  req.auth = identity;
  next();
}
