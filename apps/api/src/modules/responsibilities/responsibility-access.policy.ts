import { ConflictError, NotFoundError } from '../../errors/app-error.js';

export interface ResponsibilityAccessSubject {
  status: string;
  scopeType: string;
  groupVisibility: string | null;
  callerIsGroupMember: boolean;
  projectVisibility?: string | null;
  callerIsProjectMember?: boolean;
}

export const responsibilityAccessPolicy = {
  /**
   * OD-5.2 + OD-6.3 + OD-7.6: Private-group and private-project scoped responsibilities are
   * visible ONLY to active members of that group/project. Non-members receive 404.
   */
  assertCanView(subject: ResponsibilityAccessSubject | null): void {
    if (!subject) {
      throw new NotFoundError('Responsibility not found');
    }
    if (
      subject.scopeType === 'group' &&
      subject.groupVisibility === 'private' &&
      !subject.callerIsGroupMember
    ) {
      throw new NotFoundError('Responsibility not found');
    }
    if (
      subject.scopeType === 'project' &&
      subject.projectVisibility === 'private' &&
      !subject.callerIsProjectMember
    ) {
      throw new NotFoundError('Responsibility not found');
    }
  },

  /**
   * Active responsibilities only can receive new assignments or transfers.
   */
  assertActiveForAssignment(subject: ResponsibilityAccessSubject): void {
    if (subject.status !== 'active') {
      throw new ConflictError(
        `Cannot assign or transfer a responsibility while its status is '${subject.status}'`,
      );
    }
  },
};
