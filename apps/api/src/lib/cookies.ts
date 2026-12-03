import type { Request, Response } from 'express';
import { getEnv } from '../config/env.js';

export const ACCESS_TOKEN_COOKIE = 'bitone_access_token';
export const REFRESH_TOKEN_COOKIE = 'bitone_refresh_token';

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) {
    return {};
  }

  const cookies: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) {
      continue;
    }
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }
  return cookies;
}

export function getCookieValue(req: Request, name: string): string | undefined {
  const cookies = parseCookies(req.headers.cookie);
  return cookies[name];
}

export function setAuthCookies(
  res: Response,
  options: {
    accessToken: string;
    refreshToken: string;
    accessMaxAgeSeconds: number;
    refreshMaxAgeDays: number;
  },
): void {
  const isProd = getEnv().NODE_ENV === 'production';

  res.cookie(ACCESS_TOKEN_COOKIE, options.accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: options.accessMaxAgeSeconds * 1000,
  });

  res.cookie(REFRESH_TOKEN_COOKIE, options.refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/v1/auth',
    maxAge: options.refreshMaxAgeDays * 24 * 60 * 60 * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  const isProd = getEnv().NODE_ENV === 'production';

  res.clearCookie(ACCESS_TOKEN_COOKIE, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
  });

  res.clearCookie(REFRESH_TOKEN_COOKIE, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}
