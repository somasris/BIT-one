import type { Transporter } from 'nodemailer';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseEnv, resetEnvCache } from '../config/env.js';
import { ServiceUnavailableError } from '../errors/app-error.js';
import {
  buildPasswordResetEmailContent,
  buildWorkspaceInvitationEmailContent,
  clearCapturedEmails,
  createEmailSender,
  getCapturedInvitationEmails,
  SmtpEmailSender,
} from './email.js';
import { logger } from './logger.js';

describe('@bitone/api email delivery', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetEnvCache();
    clearCapturedEmails();
    vi.restoreAllMocks();
  });

  it('builds professional HTML and plain-text invitation emails containing the raw token and escaping HTML', () => {
    const content = buildWorkspaceInvitationEmailContent({
      to: 'invitee@example.com',
      workspaceName: 'PS <Core> & Ops',
      roleName: 'Workspace Member',
      inviterName: 'Alice <Admin>',
      token: 'raw-invite-token-123456',
      expiresAt: '2026-12-10T12:00:00.000Z',
    });

    expect(content.subject).toContain('PS <Core> & Ops');
    expect(content.text).toContain('raw-invite-token-123456');
    expect(content.text).toContain('Alice <Admin>');
    expect(content.text).toContain('Accept Invitation');

    expect(content.html).toContain('raw-invite-token-123456');
    expect(content.html).toContain('PS &lt;Core&gt; &amp; Ops');
    expect(content.html).toContain('Alice &lt;Admin&gt;');
    expect(content.html).not.toContain('<Core>');
  });

  it('throws ServiceUnavailableError when SMTP provider is selected without credentials', () => {
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/bitone';
    process.env.JWT_ACCESS_SECRET = 'a-very-long-production-secret-at-least-32-chars';
    process.env.EMAIL_PROVIDER = 'smtp';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    delete process.env.SMTP_FROM;
    resetEnvCache();

    expect(() => createEmailSender()).toThrow(ServiceUnavailableError);
  });

  it('delivers workspace invitation email via Nodemailer transporter with raw token', async () => {
    const sendMail = vi.fn().mockResolvedValue({ messageId: 'msg-1' });
    const fakeTransporter = { sendMail } as unknown as Transporter;

    const env = parseEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
      JWT_ACCESS_SECRET: 'a-very-long-production-secret-at-least-32-chars',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'smtp-user-secret',
      SMTP_PASSWORD: 'smtp-pass-secret',
      SMTP_FROM: 'BITone <noreply@example.com>',
    });

    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});
    const sender = new SmtpEmailSender(env, fakeTransporter);

    await sender.sendWorkspaceInvitationEmail({
      to: 'invitee@example.com',
      workspaceName: 'PS Core',
      roleName: 'Workspace Member',
      inviterName: 'Platform Admin',
      token: 'raw-token-abc-999',
      expiresAt: '2026-12-10T12:00:00.000Z',
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const mailArg = sendMail.mock.calls[0]?.[0] as {
      from: string;
      to: string;
      subject: string;
      text: string;
      html: string;
    };
    expect(mailArg.from).toBe('BITone <noreply@example.com>');
    expect(mailArg.to).toBe('invitee@example.com');
    expect(mailArg.text).toContain('raw-token-abc-999');
    expect(mailArg.html).toContain('raw-token-abc-999');

    const serializedLogs = JSON.stringify(infoSpy.mock.calls);
    expect(serializedLogs).not.toContain('raw-token-abc-999');
    expect(serializedLogs).not.toContain('smtp-user-secret');
    expect(serializedLogs).not.toContain('smtp-pass-secret');
  });

  it('handles SMTP failures without exposing raw tokens or credentials in logs or errors', async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error('535 Authentication failed'));
    const fakeTransporter = { sendMail } as unknown as Transporter;

    const env = parseEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
      JWT_ACCESS_SECRET: 'a-very-long-production-secret-at-least-32-chars',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'smtp-user-secret',
      SMTP_PASSWORD: 'smtp-pass-secret',
      SMTP_FROM: 'BITone <noreply@example.com>',
    });

    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const sender = new SmtpEmailSender(env, fakeTransporter);

    await expect(
      sender.sendWorkspaceInvitationEmail({
        to: 'invitee@example.com',
        workspaceName: 'PS Core',
        roleName: 'Workspace Member',
        inviterName: 'Platform Admin',
        token: 'raw-token-xyz-777',
        expiresAt: '2026-12-10T12:00:00.000Z',
      }),
    ).rejects.toThrow(ServiceUnavailableError);

    const serializedLogs = JSON.stringify(errorSpy.mock.calls);
    expect(serializedLogs).not.toContain('raw-token-xyz-777');
    expect(serializedLogs).not.toContain('smtp-user-secret');
    expect(serializedLogs).not.toContain('smtp-pass-secret');
  });

  it('captures invitation in dev mode without logging the raw token', async () => {
    process.env.NODE_ENV = 'development';
    process.env.EMAIL_PROVIDER = 'dev';
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/bitone';
    resetEnvCache();

    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});
    const sender = createEmailSender();

    await sender.sendWorkspaceInvitationEmail({
      to: 'dev-invitee@example.com',
      workspaceName: 'PS Core',
      roleName: 'Workspace Member',
      inviterName: 'Platform Admin',
      token: 'dev-secret-token-123',
      acceptUrl: 'http://localhost:5173/invitations/accept?token=dev-secret-token-123',
      expiresAt: '2026-12-10T12:00:00.000Z',
    });

    const captured = getCapturedInvitationEmails();
    expect(captured).toHaveLength(1);
    expect(captured[0]?.token).toBe('dev-secret-token-123');

    const serializedLogs = JSON.stringify(infoSpy.mock.calls);
    expect(serializedLogs).not.toContain('dev-secret-token-123');
  });

  it('builds branded HTML and plain-text password reset email with link, expiry, and ignore note', () => {
    const content = buildPasswordResetEmailContent({
      to: 'user@example.com',
      displayName: 'Alice <Admin>',
      resetUrl: 'http://localhost:5173/reset-password?token=reset-tok-123',
      expiresInMinutes: 15,
    });

    expect(content.subject).toBe('Reset your BITone password');
    expect(content.text).toContain('http://localhost:5173/reset-password?token=reset-tok-123');
    expect(content.text).toContain('15 minutes');
    expect(content.text).toContain('ignore this email');

    expect(content.html).toContain('BITone Account Security');
    expect(content.html).toContain('Alice &lt;Admin&gt;');
    expect(content.html).toContain('http://localhost:5173/reset-password?token=reset-tok-123');
    expect(content.html).toContain('15 minutes');
  });

  it('delivers password reset email via Nodemailer transporter and handles SMTP failures without leaking token or credentials', async () => {
    const sendMail = vi
      .fn()
      .mockResolvedValueOnce({ messageId: 'reset-msg-1' })
      .mockRejectedValueOnce(new Error('535 Authentication failed'));
    const fakeTransporter = { sendMail } as unknown as Transporter;

    const env = parseEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitone',
      JWT_ACCESS_SECRET: 'a-very-long-production-secret-at-least-32-chars',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      SMTP_SECURE: 'false',
      SMTP_USER: 'smtp-user-secret',
      SMTP_PASSWORD: 'smtp-pass-secret',
      SMTP_FROM: 'BITone <noreply@example.com>',
    });

    const infoSpy = vi.spyOn(logger, 'info').mockImplementation(() => {});
    const errorSpy = vi.spyOn(logger, 'error').mockImplementation(() => {});
    const sender = new SmtpEmailSender(env, fakeTransporter);

    await sender.sendPasswordResetEmail({
      to: 'user@example.com',
      displayName: 'Alice',
      resetUrl: 'http://localhost:5173/reset-password?token=secret-reset-token-999',
      expiresInMinutes: 15,
    });

    expect(sendMail).toHaveBeenCalledTimes(1);
    const mailArg = sendMail.mock.calls[0]?.[0] as {
      from: string;
      to: string;
      subject: string;
      text: string;
      html: string;
    };
    expect(mailArg.from).toBe('BITone <noreply@example.com>');
    expect(mailArg.to).toBe('user@example.com');
    expect(mailArg.text).toContain('secret-reset-token-999');
    expect(mailArg.html).toContain('secret-reset-token-999');

    await expect(
      sender.sendPasswordResetEmail({
        to: 'user@example.com',
        displayName: 'Alice',
        resetUrl: 'http://localhost:5173/reset-password?token=secret-reset-token-999',
        expiresInMinutes: 15,
      }),
    ).rejects.toThrow(ServiceUnavailableError);

    const allLogs = JSON.stringify([...infoSpy.mock.calls, ...errorSpy.mock.calls]);
    expect(allLogs).not.toContain('secret-reset-token-999');
    expect(allLogs).not.toContain('smtp-user-secret');
    expect(allLogs).not.toContain('smtp-pass-secret');
  });
});
