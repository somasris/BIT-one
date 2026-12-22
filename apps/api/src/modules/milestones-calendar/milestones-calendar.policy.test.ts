import { describe, expect, it } from 'vitest';
import { milestoneAccessPolicy } from './milestone-access.policy.js';
import { calendarAccessPolicy } from './calendar-access.policy.js';

describe('milestoneAccessPolicy', () => {
  it('returns 404 for private project to non-members', () => {
    expect(() =>
      milestoneAccessPolicy.assertCanViewProject({
        visibility: 'private',
        archivedAt: null,
        myProjectRole: null,
      }),
    ).toThrow(/not found/i);
  });

  it('blocks mutations on archived milestones with 409 Conflict', () => {
    expect(() =>
      milestoneAccessPolicy.assertCanUpdateMilestone(
        {
          projectVisibility: 'public',
          projectArchivedAt: null,
          milestoneArchivedAt: new Date(),
          myProjectRole: 'lead',
        },
        true,
      ),
    ).toThrow(/read-only/i);
  });

  it('blocks project viewers from creating or updating milestones', () => {
    expect(() =>
      milestoneAccessPolicy.assertCanCreateInProject(
        {
          visibility: 'public',
          archivedAt: null,
          myProjectRole: 'viewer',
        },
        true,
      ),
    ).toThrow(/read-only/i);
  });
});

describe('calendarAccessPolicy', () => {
  it('hides private events from non-owners', () => {
    expect(
      calendarAccessPolicy.canViewEvent(
        {
          scopeType: 'workspace',
          visibility: 'private',
          ownerMembershipId: 'member-1',
          projectVisibility: null,
          projectArchivedAt: null,
          myProjectRole: null,
        },
        'member-2',
        true,
      ),
    ).toBe(false);
  });

  it('hides private-project events from non-members', () => {
    expect(
      calendarAccessPolicy.canViewEvent(
        {
          scopeType: 'project',
          visibility: 'public',
          ownerMembershipId: 'member-1',
          projectVisibility: 'private',
          projectArchivedAt: null,
          myProjectRole: null,
        },
        'member-2',
        true,
      ),
    ).toBe(false);
  });

  it('allows owner to edit/delete their private event', () => {
    expect(
      calendarAccessPolicy.canEditEvent(
        {
          scopeType: 'workspace',
          visibility: 'private',
          ownerMembershipId: 'member-1',
          projectVisibility: null,
          projectArchivedAt: null,
          myProjectRole: null,
        },
        'member-1',
        false,
      ),
    ).toBe(true);
  });
});
