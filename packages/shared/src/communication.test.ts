import { describe, expect, it } from 'vitest';
import {
  attachmentUploadInputSchema,
  createChannelSchema,
  isRegisteredPermission,
  sendMessageSchema,
} from './index.js';

describe('@bitone/shared communication contracts', () => {
  it('registers all 6 communication permissions', () => {
    expect(isRegisteredPermission('communication:read')).toBe(true);
    expect(isRegisteredPermission('communication:create')).toBe(true);
    expect(isRegisteredPermission('communication:update')).toBe(true);
    expect(isRegisteredPermission('communication:delete')).toBe(true);
    expect(isRegisteredPermission('communication:manage_members')).toBe(true);
    expect(isRegisteredPermission('communication:manage_channels')).toBe(true);
  });

  it('validates channel scope rules', () => {
    expect(
      createChannelSchema.safeParse({
        name: 'General',
        scopeType: 'workspace',
        visibility: 'public',
      }).success,
    ).toBe(true);

    expect(
      createChannelSchema.safeParse({
        name: 'Group Chat',
        scopeType: 'group',
      }).success,
    ).toBe(false);

    expect(
      createChannelSchema.safeParse({
        name: 'Project Chat',
        scopeType: 'project',
        projectId: '11111111-1111-4111-8111-111111111111',
      }).success,
    ).toBe(true);
  });

  it('validates message body, attachments, and safe MIME types', () => {
    expect(sendMessageSchema.safeParse({ body: '' }).success).toBe(false);
    expect(sendMessageSchema.safeParse({ body: 'Hello team!' }).success).toBe(true);

    expect(
      attachmentUploadInputSchema.safeParse({
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        contentBase64: 'AAAA',
      }).success,
    ).toBe(false);

    expect(
      attachmentUploadInputSchema.safeParse({
        fileName: '../secret.txt',
        mimeType: 'text/plain',
        contentBase64: 'AAAA',
      }).success,
    ).toBe(false);

    expect(
      attachmentUploadInputSchema.safeParse({
        fileName: 'notes.pdf',
        mimeType: 'application/pdf',
        contentBase64: 'JVBERi0xLjQ=',
      }).success,
    ).toBe(true);
  });
});
