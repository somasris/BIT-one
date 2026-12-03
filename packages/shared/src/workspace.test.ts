import { describe, expect, it } from 'vitest';
import {
  createWorkspaceInvitationSchema,
  createWorkspaceSchema,
  normalizeWorkspaceSlug,
  updateWorkspaceSchema,
  updateWorkspaceSettingsSchema,
} from './workspace.js';

describe('workspace shared schemas', () => {
  it('normalizes workspace slugs cleanly', () => {
    expect(normalizeWorkspaceSlug('  PS Core  ')).toBe('ps-core');
    expect(normalizeWorkspaceSlug('Engineering & Ops!')).toBe('engineering-ops');
    expect(normalizeWorkspaceSlug('---Alpha--123---')).toBe('alpha-123');
  });

  it('validates createWorkspaceSchema and rejects unexpected fields', () => {
    const valid = createWorkspaceSchema.parse({
      name: 'PS Core',
      slug: 'ps-core',
      description: 'Initial workspace',
    });
    expect(valid.name).toBe('PS Core');
    expect(valid.slug).toBe('ps-core');

    expect(() =>
      createWorkspaceSchema.parse({
        name: 'Tamper',
        workspaceId: '00000000-0000-4000-8000-000000000001',
      }),
    ).toThrow();
  });

  it('requires at least one field on updateWorkspaceSchema and updateWorkspaceSettingsSchema', () => {
    expect(() => updateWorkspaceSchema.parse({})).toThrow();
    expect(() => updateWorkspaceSettingsSchema.parse({})).toThrow();

    expect(updateWorkspaceSchema.parse({ name: 'New Name' }).name).toBe('New Name');
    expect(
      updateWorkspaceSettingsSchema.parse({ allowMemberInvites: true }).allowMemberInvites,
    ).toBe(true);
  });

  it('normalizes email and defaults expiresInDays on createWorkspaceInvitationSchema', () => {
    const parsed = createWorkspaceInvitationSchema.parse({
      email: '  Alice@Example.com ',
    });
    expect(parsed.email).toBe('alice@example.com');
    expect(parsed.expiresInDays).toBe(7);

    expect(() =>
      createWorkspaceInvitationSchema.parse({
        email: 'alice@example.com',
        workspaceId: '00000000-0000-4000-8000-000000000001',
      }),
    ).toThrow();
  });
});
