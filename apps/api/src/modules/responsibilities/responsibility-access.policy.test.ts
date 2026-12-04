import { describe, expect, it } from 'vitest';
import { ConflictError, NotFoundError } from '../../errors/app-error.js';
import { responsibilityAccessPolicy } from './responsibility-access.policy.js';

describe('responsibilityAccessPolicy', () => {
  it('hides private-group responsibilities from non-members with 404 (OD-5.2 + OD-6.3)', () => {
    expect(() => responsibilityAccessPolicy.assertCanView(null)).toThrow(NotFoundError);
    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'group',
        groupVisibility: 'private',
        callerIsGroupMember: false,
      }),
    ).toThrow(NotFoundError);

    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'group',
        groupVisibility: 'private',
        callerIsGroupMember: true,
      }),
    ).not.toThrow();

    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'workspace',
        groupVisibility: null,
        callerIsGroupMember: false,
      }),
    ).not.toThrow();
  });

  it('hides private-project responsibilities from non-members with 404 (OD-7.1 + OD-7.6)', () => {
    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'project',
        groupVisibility: null,
        callerIsGroupMember: false,
        projectVisibility: 'private',
        callerIsProjectMember: false,
      }),
    ).toThrow(NotFoundError);

    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'project',
        groupVisibility: null,
        callerIsGroupMember: false,
        projectVisibility: 'private',
        callerIsProjectMember: true,
      }),
    ).not.toThrow();

    expect(() =>
      responsibilityAccessPolicy.assertCanView({
        status: 'active',
        scopeType: 'project',
        groupVisibility: null,
        callerIsGroupMember: false,
        projectVisibility: 'public',
        callerIsProjectMember: false,
      }),
    ).not.toThrow();
  });

  it('blocks assignments on inactive or archived responsibilities', () => {
    expect(() =>
      responsibilityAccessPolicy.assertActiveForAssignment({
        status: 'inactive',
        scopeType: 'workspace',
        groupVisibility: null,
        callerIsGroupMember: true,
      }),
    ).toThrow(ConflictError);

    expect(() =>
      responsibilityAccessPolicy.assertActiveForAssignment({
        status: 'archived',
        scopeType: 'workspace',
        groupVisibility: null,
        callerIsGroupMember: true,
      }),
    ).toThrow(ConflictError);

    expect(() =>
      responsibilityAccessPolicy.assertActiveForAssignment({
        status: 'active',
        scopeType: 'workspace',
        groupVisibility: null,
        callerIsGroupMember: true,
      }),
    ).not.toThrow();
  });
});
