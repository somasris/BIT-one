import nodemailer, { type Transporter } from 'nodemailer';
import { getEnv, type AppEnv } from '../config/env.js';
import { ServiceUnavailableError } from '../errors/app-error.js';
import { logger } from './logger.js';

export interface PasswordResetEmailPayload {
  to: string;
  displayName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface WorkspaceInvitationEmailPayload {
  to: string;
  workspaceName: string;
  roleName: string;
  inviterName: string;
  token: string;
  acceptUrl?: string;
  expiresAt: string;
}

export interface EmailSender {
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void>;
  sendWorkspaceInvitationEmail(payload: WorkspaceInvitationEmailPayload): Promise<void>;
}

const capturedEmails: PasswordResetEmailPayload[] = [];
const capturedInvitationEmails: WorkspaceInvitationEmailPayload[] = [];

export function getCapturedEmails(): readonly PasswordResetEmailPayload[] {
  return capturedEmails;
}

export function getCapturedInvitationEmails(): readonly WorkspaceInvitationEmailPayload[] {
  return capturedInvitationEmails;
}

export function clearCapturedEmails(): void {
  capturedEmails.length = 0;
  capturedInvitationEmails.length = 0;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function buildWorkspaceInvitationEmailContent(payload: WorkspaceInvitationEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = `Invitation to join ${payload.workspaceName} on BITone`;
  const expiresLabel = new Date(payload.expiresAt).toUTCString();

  const text = [
    `Hello,`,
    '',
    `${payload.inviterName} has invited you to join the "${payload.workspaceName}" workspace on BITone as "${payload.roleName}".`,
    '',
    `Your invitation token:`,
    payload.token,
    '',
    `How to accept:`,
    `1. Sign in (or create an account) on BITone using ${payload.to}.`,
    `2. Open the Workspaces section and choose "Accept Invitation" (or visit /invitations/accept).`,
    `3. Enter the invitation token above to join ${payload.workspaceName}.`,
    '',
    `This invitation expires on: ${expiresLabel}`,
    '',
    `If you were not expecting this invitation, you can safely ignore this email or reject it in BITone.`,
  ].join('\n');

  const safeWorkspace = escapeHtml(payload.workspaceName);
  const safeInviter = escapeHtml(payload.inviterName);
  const safeRole = escapeHtml(payload.roleName);
  const safeToken = escapeHtml(payload.token);
  const safeRecipient = escapeHtml(payload.to);
  const safeExpires = escapeHtml(expiresLabel);

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 24px;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #64748b;">BITone Workspace Invitation</p>
      <h1 style="margin: 0 0 16px; font-size: 20px; color: #0f172a;">Join ${safeWorkspace}</h1>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #334155;">
        <strong>${safeInviter}</strong> has invited you to join <strong>${safeWorkspace}</strong> on BITone with the role <strong>${safeRole}</strong>.
      </p>
      <div style="background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin: 16px 0;">
        <p style="margin: 0 0 6px; font-size: 12px; font-weight: 600; color: #475569;">Invitation Token (copy and paste into BITone):</p>
        <p style="margin: 0; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; word-break: break-all; color: #0f172a;">${safeToken}</p>
      </div>
      <p style="margin: 0 0 8px; font-size: 14px; font-weight: 600; color: #0f172a;">How to accept:</p>
      <ol style="margin: 0 0 16px; padding-left: 20px; font-size: 14px; line-height: 1.6; color: #334155;">
        <li>Sign in or register on BITone with <strong>${safeRecipient}</strong>.</li>
        <li>Open <strong>Workspaces</strong> and select <strong>Accept Invitation</strong>.</li>
        <li>Paste the invitation token above to join the workspace.</li>
      </ol>
      <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
        Expires: <strong>${safeExpires}</strong>
      </p>
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        If you did not expect this invitation, you can ignore this email or reject the invitation in BITone.
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

export function buildPasswordResetEmailContent(payload: PasswordResetEmailPayload): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = 'Reset your BITone password';
  const ttlLabel = `${payload.expiresInMinutes} minutes`;

  const text = [
    `Hello ${payload.displayName},`,
    '',
    'We received a request to reset the password for your BITone account.',
    '',
    `Reset your password using the link below (valid for ${ttlLabel}):`,
    payload.resetUrl,
    '',
    'This link can only be used once and will expire automatically.',
    'If you did not request a password reset, you can safely ignore this email — your password will remain unchanged.',
  ].join('\n');

  const safeName = escapeHtml(payload.displayName);
  const safeUrl = escapeHtml(payload.resetUrl);
  const safeTtl = escapeHtml(ttlLabel);

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background-color: #f8fafc; color: #0f172a; padding: 24px;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 24px;">
      <p style="margin: 0 0 8px; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #64748b;">BITone Account Security</p>
      <h1 style="margin: 0 0 16px; font-size: 20px; color: #0f172a;">Reset Your Password</h1>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #334155;">
        Hello <strong>${safeName}</strong>, we received a request to reset your BITone account password.
      </p>
      <div style="margin: 20px 0;">
        <a href="${safeUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 10px 18px; border-radius: 6px;">
          Reset Password
        </a>
      </div>
      <p style="margin: 0 0 8px; font-size: 12px; color: #475569;">
        Or copy and paste this link into your browser:
      </p>
      <p style="margin: 0 0 16px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 12px; word-break: break-all; color: #0f172a; background-color: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px;">
        ${safeUrl}
      </p>
      <p style="margin: 0 0 8px; font-size: 12px; color: #64748b;">
        This password reset link expires in <strong>${safeTtl}</strong> and can only be used once.
      </p>
      <p style="margin: 0; font-size: 12px; color: #64748b;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

class DevEmailSender implements EmailSender {
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    capturedEmails.push(payload);
    logger.info('Development password reset email captured (no SMTP configured)', {
      to: payload.to,
      expiresInMinutes: payload.expiresInMinutes,
    });
  }

  async sendWorkspaceInvitationEmail(payload: WorkspaceInvitationEmailPayload): Promise<void> {
    capturedInvitationEmails.push(payload);
    logger.info('Development workspace invitation email captured (no SMTP configured)', {
      to: payload.to,
      workspaceName: payload.workspaceName,
      expiresAt: payload.expiresAt,
    });
  }
}

class TestEmailSender implements EmailSender {
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    capturedEmails.push(payload);
  }

  async sendWorkspaceInvitationEmail(payload: WorkspaceInvitationEmailPayload): Promise<void> {
    capturedInvitationEmails.push(payload);
  }
}

export class SmtpEmailSender implements EmailSender {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(env: AppEnv, transporter?: Transporter) {
    if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD || !env.SMTP_FROM) {
      throw new ServiceUnavailableError(
        'SMTP email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM.',
      );
    }

    this.from = env.SMTP_FROM;
    this.transporter =
      transporter ??
      nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASSWORD,
        },
      });
  }

  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    const content = buildPasswordResetEmailContent(payload);
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: payload.to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
      logger.info('Password reset email delivered via SMTP', { to: payload.to });
    } catch (error) {
      logger.error('Failed to deliver password reset email via SMTP', {
        to: payload.to,
        errorMessage: error instanceof Error ? error.message : 'Unknown SMTP error',
      });
      throw new ServiceUnavailableError(
        'Unable to send password reset email. Please verify SMTP configuration and try again.',
      );
    }
  }

  async sendWorkspaceInvitationEmail(payload: WorkspaceInvitationEmailPayload): Promise<void> {
    const content = buildWorkspaceInvitationEmailContent(payload);
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: payload.to,
        subject: content.subject,
        text: content.text,
        html: content.html,
      });
      logger.info('Workspace invitation email delivered via SMTP', {
        to: payload.to,
        workspaceName: payload.workspaceName,
      });
    } catch (error) {
      logger.error('Failed to deliver workspace invitation email via SMTP', {
        to: payload.to,
        workspaceName: payload.workspaceName,
        errorMessage: error instanceof Error ? error.message : 'Unknown SMTP error',
      });
      throw new ServiceUnavailableError(
        'Unable to send workspace invitation email. Please verify SMTP configuration and try again.',
      );
    }
  }
}

export function createEmailSender(): EmailSender {
  const env = getEnv();
  if (env.EMAIL_PROVIDER === 'test') {
    return new TestEmailSender();
  }
  if (env.EMAIL_PROVIDER === 'smtp' || env.NODE_ENV === 'production') {
    return new SmtpEmailSender(env);
  }
  return new DevEmailSender();
}
