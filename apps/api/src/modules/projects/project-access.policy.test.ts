import { describe, expect, it } from 'vitest';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';
import { projectAccessPolicy, type ProjectAccessSubject } from './project-access.policy.js';

const basePublic: ProjectAccessSubject = {
  visibility: 'public',
  archivedAt: null,
  ownerMembershipId: 'owner-1',
  myProjectRole: null,
};

const basePrivateNonMember: ProjectAccessSubject = {
  visibility: 'private',
  archivedAt: null,
  ownerMembershipId: 'owner-1',
  myProjectRole: null,
};

const basePrivateLead: ProjectAccessSubject = {
  visibility: 'private',
  archivedAt: null,
  ownerMembershipId: 'owner-1',
  myProjectRole: 'lead',
};

describe('projectAccessPolicy', () => {
  it('throws 404 for null or private non-member projects (OD-7.1)', () => {
    expect(() => projectAccessPolicy.assertCanView(null)).toThrow(NotFoundError);
    expect(() => projectAccessPolicy.assertCanView(basePrivateNonMember)).toThrow(NotFoundError);
    expect(() => projectAccessPolicy.assertCanView(basePublic)).not.toThrow();
    expect(() => projectAccessPolicy.assertCanView(basePrivateLead)).not.toThrow();
  });

  it('blocks metadata, ownership, and member mutations on archived projects with 409 (OD-7.2)', () => {
    const archived: ProjectAccessSubject = { ...basePrivateLead, archivedAt: new Date() };
    expect(() => projectAccessPolicy.assertCanUpdateMetadata(archived, true)).toThrow(
      ConflictError,
    );
    expect(() => projectAccessPolicy.assertCanTransferOwnership(archived, 'owner-1', true)).toThrow(
      ConflictError,
    );
    expect(() => projectAccessPolicy.assertCanManageMembers(archived, true)).toThrow(ConflictError);
    expect(() => projectAccessPolicy.assertCanLeave(archived)).toThrow(ConflictError);
  });

  it('allows project lead to update metadata and manage members without workspace permissions (OD-7.3, OD-7.4)', () => {
    expect(() => projectAccessPolicy.assertCanUpdateMetadata(basePrivateLead, false)).not.toThrow();
    expect(() => projectAccessPolicy.assertCanManageMembers(basePrivateLead, false)).not.toThrow();
  });

  it('blocks non-lead without workspace permission from updating metadata or managing members', () => {
    const member: ProjectAccessSubject = { ...basePublic, myProjectRole: 'member' };
    expect(() => projectAccessPolicy.assertCanUpdateMetadata(member, false)).toThrow(
      ForbiddenError,
    );
    expect(() => projectAccessPolicy.assertCanManageMembers(member, false)).toThrow(ForbiddenError);
  });

  it('requires project:delete for archive/restore even for project leads (OD-7.2)', () => {
    expect(() => projectAccessPolicy.assertCanArchiveOrRestore(basePrivateLead, false)).toThrow(
      ForbiddenError,
    );
    expect(() =>
      projectAccessPolicy.assertCanArchiveOrRestore(basePrivateLead, true),
    ).not.toThrow();
  });
});
