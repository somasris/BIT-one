import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { resetEnvCache } from '../../config/env.js';
import { clearCapturedEmails, getCapturedEmails } from '../../lib/email.js';
import { connectDatabase, disconnectDatabase, prisma } from '../../lib/prisma.js';
import { hashToken } from '../../lib/tokens.js';

function loadApiEnvIfMissing(): void {
  if (!process.env.DATABASE_URL) {
    const envPath = resolve(process.cwd(), '.env');
    if (existsSync(envPath) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(envPath);
    }
  }
  process.env.EMAIL_PROVIDER = 'test';
  resetEnvCache();
}

function extractCookieValue(
  setCookieHeaders: string[] | string | undefined,
  name: string,
): string | null {
  if (!setCookieHeaders) {
    return null;
  }
  const list = Array.isArray(setCookieHeaders) ? setCookieHeaders : [setCookieHeaders];
  for (const cookie of list) {
    if (cookie.startsWith(`${name}=`)) {
      const end = cookie.indexOf(';');
      return decodeURIComponent(cookie.slice(name.length + 1, end === -1 ? undefined : end));
    }
  }
  return null;
}

describe('@bitone/api auth module integration (PostgreSQL)', () => {
  const app = createApp();

  beforeAll(async () => {
    loadApiEnvIfMissing();
    await connectDatabase();
  });

  beforeEach(async () => {
    clearCapturedEmails();
    await prisma.passwordResetToken.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.passwordResetToken.deleteMany();
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
    await disconnectDatabase();
  });

  it('registers a global user on Web with HttpOnly cookies, scrypt hash, and rejects duplicates', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      email: '  Alice@BITone.dev ',
      password: 'correct-horse-battery',
      displayName: 'Alice',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.user.email).toBe('alice@bitone.dev');
    expect(res.body.data.user.displayName).toBe('Alice');
    expect(res.body.data.user.isActive).toBe(true);
    expect(res.body.data.user.emailVerifiedAt).toBeNull();
    expect(res.body.data.tokens.accessToken).toBeTruthy();
    expect(res.body.data.tokens.refreshToken).toBeUndefined();

    const setCookies = res.headers['set-cookie'];
    expect(extractCookieValue(setCookies, 'bitone_access_token')).toBeTruthy();
    expect(extractCookieValue(setCookies, 'bitone_refresh_token')).toBeTruthy();

    const dbUser = await prisma.user.findUnique({ where: { email: 'alice@bitone.dev' } });
    expect(dbUser).not.toBeNull();
    expect(dbUser?.passwordHash).toMatch(/^scrypt\$N=16384,r=8,p=1\$/);
    expect(dbUser?.passwordHash).not.toContain('correct-horse-battery');

    const dup = await request(app).post('/api/v1/auth/register').send({
      email: 'alice@bitone.dev',
      password: 'another-password-123',
      displayName: 'Alice 2',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('CONFLICT');
  });

  it('authenticates Mobile client with Bearer + refreshToken body and rejects invalid credentials', async () => {
    await request(app).post('/api/v1/auth/register').set('X-Client-Platform', 'mobile').send({
      email: 'bob@bitone.dev',
      password: 'mobile-password-123',
      displayName: 'Bob',
    });

    const badPass = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'bob@bitone.dev',
        password: 'wrong-password',
      });
    expect(badPass.status).toBe(401);
    expect(badPass.body.code).toBe('UNAUTHORIZED');

    const unknownEmail = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'nobody@bitone.dev',
        password: 'wrong-password',
      });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.message).toBe(badPass.body.message);

    const ok = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'bob@bitone.dev',
        password: 'mobile-password-123',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.data.tokens.refreshToken).toBeTruthy();
    expect(ok.headers['set-cookie']).toBeUndefined();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${ok.body.data.tokens.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('bob@bitone.dev');
  });

  it('rotates refresh tokens and revokes entire family on reuse detection', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'carol@bitone.dev',
        password: 'carol-password-123',
        displayName: 'Carol',
      });

    const token1 = reg.body.data.tokens.refreshToken as string;

    const refresh1 = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Platform', 'mobile')
      .send({ refreshToken: token1 });
    expect(refresh1.status).toBe(200);

    const token2 = refresh1.body.data.tokens.refreshToken as string;
    const access2 = refresh1.body.data.tokens.accessToken as string;
    expect(token2).not.toBe(token1);

    // Replay old token1 -> must fail and revoke the entire session family (including token2).
    const replay = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Platform', 'mobile')
      .send({ refreshToken: token1 });
    expect(replay.status).toBe(401);

    const afterRevoke = await request(app)
      .post('/api/v1/auth/refresh')
      .set('X-Client-Platform', 'mobile')
      .send({ refreshToken: token2 });
    expect(afterRevoke.status).toBe(401);

    // Protected route check must also fail because the session in DB is now revoked.
    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${access2}`);
    expect(meRes.status).toBe(401);
  });

  it('handles concurrent refresh requests safely so only one succeeds', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'dave@bitone.dev',
        password: 'dave-password-123',
        displayName: 'Dave',
      });

    const token = reg.body.data.tokens.refreshToken as string;

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Client-Platform', 'mobile')
        .send({ refreshToken: token }),
      request(app)
        .post('/api/v1/auth/refresh')
        .set('X-Client-Platform', 'mobile')
        .send({ refreshToken: token }),
    ]);

    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 401]);
  });

  it('supports Web cookie auth, logout, logout-all, and session management', async () => {
    const agent1 = request.agent(app);
    const agent2 = request.agent(app);

    await agent1.post('/api/v1/auth/register').send({
      email: 'eve@bitone.dev',
      password: 'eve-password-123',
      displayName: 'Eve',
    });

    await agent2.post('/api/v1/auth/login').send({
      email: 'eve@bitone.dev',
      password: 'eve-password-123',
    });

    const sessionsRes = await agent1.get('/api/v1/auth/sessions');
    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(2);

    const otherSession = sessionsRes.body.data.sessions.find(
      (s: { isCurrent: boolean }) => !s.isCurrent,
    ) as { id: string };
    const revokeRes = await agent1.delete(`/api/v1/auth/sessions/${otherSession.id}`);
    expect(revokeRes.status).toBe(200);

    // agent2's session is now revoked -> /me must return 401
    const agent2Me = await agent2.get('/api/v1/auth/me');
    expect(agent2Me.status).toBe(401);

    // agent1 logout-all revokes remaining sessions
    const logoutAllRes = await agent1.post('/api/v1/auth/logout-all');
    expect(logoutAllRes.status).toBe(200);

    const agent1Me = await agent1.get('/api/v1/auth/me');
    expect(agent1Me.status).toBe(401);
  });

  it('prevents cross-user session revocation with 403 FORBIDDEN', async () => {
    const regA = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'usera@bitone.dev',
        password: 'password-a-123',
        displayName: 'User A',
      });

    const regB = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'userb@bitone.dev',
        password: 'password-b-123',
        displayName: 'User B',
      });

    const sessionsA = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Authorization', `Bearer ${regA.body.data.tokens.accessToken}`);
    const sessionAId = sessionsA.body.data.sessions[0].id as string;

    const hijackAttempt = await request(app)
      .delete(`/api/v1/auth/sessions/${sessionAId}`)
      .set('Authorization', `Bearer ${regB.body.data.tokens.accessToken}`);
    expect(hijackAttempt.status).toBe(403);
    expect(hijackAttempt.body.code).toBe('FORBIDDEN');
  });

  it('supports forgot-password anti-enumeration, single-use reset, and revokes all sessions', async () => {
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'frank@bitone.dev',
        password: 'old-password-123',
        displayName: 'Frank',
      });

    const unknownForgot = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'missing@bitone.dev',
    });
    expect(unknownForgot.status).toBe(200);
    expect(getCapturedEmails()).toHaveLength(0);

    const knownForgot = await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'frank@bitone.dev',
    });
    expect(knownForgot.status).toBe(200);
    expect(knownForgot.body.data.message).toBe(unknownForgot.body.data.message);

    const emails = getCapturedEmails();
    expect(emails).toHaveLength(1);
    const resetUrl = new URL(emails[0]!.resetUrl);
    const rawToken = resetUrl.searchParams.get('token')!;
    expect(rawToken).toBeTruthy();

    // Only SHA-256 hash stored in DB
    const dbToken = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(rawToken) },
    });
    expect(dbToken).not.toBeNull();

    const resetRes = await request(app).post('/api/v1/auth/reset-password').send({
      token: rawToken,
      newPassword: 'new-password-456',
    });
    expect(resetRes.status).toBe(200);

    // Single-use: reusing the token fails
    const reuseReset = await request(app).post('/api/v1/auth/reset-password').send({
      token: rawToken,
      newPassword: 'another-password-789',
    });
    expect(reuseReset.status).toBe(400);

    // Expired token is rejected
    await request(app).post('/api/v1/auth/forgot-password').send({
      email: 'frank@bitone.dev',
    });
    const latestEmail = getCapturedEmails().at(-1)!;
    const expiredRawToken = new URL(latestEmail.resetUrl).searchParams.get('token')!;
    await prisma.passwordResetToken.update({
      where: { tokenHash: hashToken(expiredRawToken) },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expiredReset = await request(app).post('/api/v1/auth/reset-password').send({
      token: expiredRawToken,
      newPassword: 'expired-password-789',
    });
    expect(expiredReset.status).toBe(400);

    // Prior session was revoked
    const meOld = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${reg.body.data.tokens.accessToken}`);
    expect(meOld.status).toBe(401);

    // New password works
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Client-Platform', 'mobile')
      .send({
        email: 'frank@bitone.dev',
        password: 'new-password-456',
      });
    expect(newLogin.status).toBe(200);
  });

  it('enforces CSRF Origin check on cookie requests and rate limiting (429)', async () => {
    const csrfRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', 'bitone_refresh_token=dummy')
      .set('Origin', 'https://evil.example.com');
    expect(csrfRes.status).toBe(403);
    expect(csrfRes.body.code).toBe('FORBIDDEN');

    let lastStatus = 200;
    for (let i = 0; i < 6; i += 1) {
      const r = await request(app)
        .post('/api/v1/auth/forgot-password')
        .set('X-Test-Rate-Limit', 'true')
        .send({ email: 'ratelimit@bitone.dev' });
      lastStatus = r.status;
    }
    expect(lastStatus).toBe(429);
  });
});
