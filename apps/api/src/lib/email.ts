import { getEnv } from '../config/env.js';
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
  acceptUrl: string;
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

class DevEmailSender implements EmailSender {
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    capturedEmails.push(payload);
    logger.info('Development password reset email captured', {
      to: payload.to,
      resetUrl: payload.resetUrl,
      expiresInMinutes: payload.expiresInMinutes,
    });
  }

  async sendWorkspaceInvitationEmail(payload: WorkspaceInvitationEmailPayload): Promise<void> {
    capturedInvitationEmails.push(payload);
    logger.info('Development workspace invitation email captured', {
      to: payload.to,
      workspaceName: payload.workspaceName,
      acceptUrl: payload.acceptUrl,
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

class ProductionEmailSenderGuard implements EmailSender {
  async sendPasswordResetEmail(): Promise<void> {
    throw new ServiceUnavailableError(
      'Production email delivery provider is not configured for password reset',
    );
  }

  async sendWorkspaceInvitationEmail(): Promise<void> {
    throw new ServiceUnavailableError(
      'Production email delivery provider is not configured for workspace invitations',
    );
  }
}

export function createEmailSender(): EmailSender {
  const env = getEnv();
  if (env.EMAIL_PROVIDER === 'test') {
    return new TestEmailSender();
  }
  if (env.EMAIL_PROVIDER === 'dev' && env.NODE_ENV !== 'production') {
    return new DevEmailSender();
  }
  return new ProductionEmailSenderGuard();
}
