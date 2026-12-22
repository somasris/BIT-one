import { describe, expect, it } from 'vitest';
import { communicationAccessPolicy } from './communication-access.policy.js';

describe('communicationAccessPolicy', () => {
  it('hides private workspace channels from non-members', () => {
    expect(
      communicationAccessPolicy.canViewChannel(
        {
          scopeType: 'workspace',
          visibility: 'private',
          channelArchivedAt: null,
          myChannelRole: null,
          groupVisibility: null,
          groupStatus: null,
          myGroupRole: null,
          projectVisibility: null,
          projectArchivedAt: null,
          myProjectRole: null,
        },
        true,
      ),
    ).toBe(false);
  });

  it('hides private project channels from non-members even with workspace communication:read', () => {
    expect(
      communicationAccessPolicy.canViewChannel(
        {
          scopeType: 'project',
          visibility: 'public',
          channelArchivedAt: null,
          myChannelRole: null,
          groupVisibility: null,
          groupStatus: null,
          myGroupRole: null,
          projectVisibility: 'private',
          projectArchivedAt: null,
          myProjectRole: null,
        },
        true,
      ),
    ).toBe(false);
  });

  it('blocks project viewers from sending messages', () => {
    expect(() =>
      communicationAccessPolicy.assertCanSendOrReact(
        {
          scopeType: 'project',
          visibility: 'public',
          channelArchivedAt: null,
          myChannelRole: null,
          groupVisibility: null,
          groupStatus: null,
          myGroupRole: null,
          projectVisibility: 'public',
          projectArchivedAt: null,
          myProjectRole: 'viewer',
        },
        true,
      ),
    ).toThrow(/read-only/i);
  });

  it('blocks editing another user message', () => {
    expect(() =>
      communicationAccessPolicy.assertCanEditMessage(
        {
          scopeType: 'workspace',
          visibility: 'public',
          channelArchivedAt: null,
          myChannelRole: 'member',
          groupVisibility: null,
          groupStatus: null,
          myGroupRole: null,
          projectVisibility: null,
          projectArchivedAt: null,
          myProjectRole: null,
        },
        'member-1',
        'member-2',
        null,
        true,
      ),
    ).toThrow(/only edit your own/i);
  });
});
