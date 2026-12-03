import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { AuthenticatedIdentity } from '@bitone/types';
import { getEnv } from '../config/env.js';
import { UnauthorizedError } from '../errors/app-error.js';

export function generateOpaqueToken(bytes = 48): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getAccessSecretKey(): Uint8Array {
  return new TextEncoder().encode(getEnv().JWT_ACCESS_SECRET);
}

export async function signAccessToken(identity: AuthenticatedIdentity): Promise<{
  accessToken: string;
  expiresInSeconds: number;
}> {
  const env = getEnv();
  const expiresInSeconds = env.JWT_ACCESS_TTL_SECONDS;

  const accessToken = await new SignJWT({
    sid: identity.sessionId,
    email: identity.email,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(identity.userId)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .sign(getAccessSecretKey());

  return { accessToken, expiresInSeconds };
}

export async function verifyAccessToken(token: string): Promise<AuthenticatedIdentity> {
  try {
    const { payload } = await jwtVerify(token, getAccessSecretKey(), {
      algorithms: ['HS256'],
    });

    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      typeof payload.email !== 'string'
    ) {
      throw new UnauthorizedError('Invalid access token');
    }

    return {
      userId: payload.sub,
      sessionId: payload.sid,
      email: payload.email,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    throw new UnauthorizedError('Invalid or expired access token');
  }
}
