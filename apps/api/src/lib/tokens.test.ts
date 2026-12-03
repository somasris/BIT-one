import { describe, expect, it } from 'vitest';
import { generateOpaqueToken, hashToken, signAccessToken, verifyAccessToken } from './tokens.js';

describe('@bitone/api token utilities', () => {
  it('generates unique opaque tokens and deterministic SHA-256 hashes', () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();

    expect(t1.length).toBeGreaterThanOrEqual(48);
    expect(t1).not.toBe(t2);
    expect(hashToken(t1)).toHaveLength(64);
    expect(hashToken(t1)).toBe(hashToken(t1));
    expect(hashToken(t1)).not.toBe(hashToken(t2));
  });

  it('signs and verifies JWT access tokens', async () => {
    const identity = {
      userId: '550e8400-e29b-41d4-a716-446655440000',
      sessionId: '660e8400-e29b-41d4-a716-446655440000',
      email: 'alice@example.com',
    };

    const { accessToken, expiresInSeconds } = await signAccessToken(identity);
    expect(expiresInSeconds).toBe(900);

    const verified = await verifyAccessToken(accessToken);
    expect(verified).toEqual(identity);
  });

  it('rejects tampered or invalid JWT access tokens', async () => {
    await expect(verifyAccessToken('invalid.jwt.token')).rejects.toThrow(
      /Invalid or expired access token/,
    );
  });
});
