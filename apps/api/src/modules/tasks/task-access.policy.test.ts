import { describe, expect, it } from 'vitest';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';
import { taskAccessPolicy } from './task-access.policy.js';

describe('taskAccessPolicy', () => {
  it('returns 404 for private projects when caller is not an active project member', () => {
    expect(() =>
      taskAccessPolicy.assertCanViewProject({
        visibility: 'private',
        archivedAt: null,
        myProjectRole: null,
      }),
    ).toThrow(NotFoundError);

    expect(() =>
      taskAccessPolicy.assertCanViewTask({
        projectVisibility: 'private',
        projectArchivedAt: null,
        taskArchivedAt: null,
        myProjectRole: null,
      }),
    ).toThrow(NotFoundError);
  });

  it('blocks mutations on archived projects and archived tasks with 409 Conflict', () => {
    expect(() =>
      taskAccessPolicy.assertCanUpdateTask(
        {
          projectVisibility: 'public',
          projectArchivedAt: new Date(),
          taskArchivedAt: null,
          myProjectRole: 'lead',
        },
        true,
      ),
    ).toThrow(ConflictError);

    expect(() =>
      taskAccessPolicy.assertCanUpdateTask(
        {
          projectVisibility: 'public',
          projectArchivedAt: null,
          taskArchivedAt: new Date(),
          myProjectRole: 'lead',
        },
        true,
      ),
    ).toThrow(ConflictError);
  });

  it('keeps project viewers read-only even with workspace task:update/create', () => {
    expect(() =>
      taskAccessPolicy.assertCanCreateInProject(
        {
          visibility: 'public',
          archivedAt: null,
          myProjectRole: 'viewer',
        },
        true,
      ),
    ).toThrow(ForbiddenError);

    expect(() =>
      taskAccessPolicy.assertCanUpdateTask(
        {
          projectVisibility: 'public',
          projectArchivedAt: null,
          taskArchivedAt: null,
          myProjectRole: 'viewer',
        },
        true,
      ),
    ).toThrow(ForbiddenError);
  });

  it('requires task:assign or project lead for task assignment', () => {
    expect(() =>
      taskAccessPolicy.assertCanAssignTask(
        {
          projectVisibility: 'public',
          projectArchivedAt: null,
          taskArchivedAt: null,
          myProjectRole: 'member',
        },
        false,
      ),
    ).toThrow(ForbiddenError);

    expect(() =>
      taskAccessPolicy.assertCanAssignTask(
        {
          projectVisibility: 'public',
          projectArchivedAt: null,
          taskArchivedAt: null,
          myProjectRole: 'lead',
        },
        false,
      ),
    ).not.toThrow();
  });
});
