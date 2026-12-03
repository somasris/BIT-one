import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/env.js';
import { ForbiddenError } from '../errors/app-error.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractOrigin(headerValue: string | undefined): string | null {
  if (!headerValue) {
    return null;
  }
  try {
    return new URL(headerValue).origin;
  } catch {
    return null;
  }
}

/**
 * Validates Origin/Referer against CORS_ORIGIN for cookie-authenticated state-changing requests.
 */
export function csrfOriginCheck(req: Request, _res: Response, next: NextFunction): void {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    next();
    return;
  }

  const hasBearer = req.headers.authorization?.startsWith('Bearer ');
  const hasCookie = Boolean(req.headers.cookie);
  if (hasBearer || !hasCookie) {
    next();
    return;
  }

  const requestOrigin = extractOrigin(req.headers.origin) ?? extractOrigin(req.headers.referer);
  if (!requestOrigin) {
    // Allow non-browser clients (e.g. Supertest without Origin header)
    next();
    return;
  }

  const allowedOrigins = new Set(
    getEnv()
      .CORS_ORIGIN.split(',')
      .map((origin) => origin.trim()),
  );

  if (!allowedOrigins.has(requestOrigin)) {
    throw new ForbiddenError('Invalid request origin');
  }

  next();
}
