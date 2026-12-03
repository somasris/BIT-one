import { getEnv } from '../config/env.js';
import { ServiceUnavailableError } from '../errors/app-error.js';
import { logger } from './logger.js';

export interface PasswordResetEmailPayload {
  to: string;
  displayName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export interface EmailSender {
  sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void>;
}

const capturedEmails: PasswordResetEmailPayload[] = [];

export function getCapturedEmails(): readonly PasswordResetEmailPayload[] {
  return capturedEmails;
}

export function clearCapturedEmails(): void {
  capturedEmails.length = 0;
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
}

class TestEmailSender implements EmailSender {
  async sendPasswordResetEmail(payload: PasswordResetEmailPayload): Promise<void> {
    capturedEmails.push(payload);
  }
}

class ProductionEmailSenderGuard implements EmailSender {
  async sendPasswordResetEmail(): Promise<void> {
    throw new ServiceUnavailableError(
      'Production email delivery provider is not configured for password reset',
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
