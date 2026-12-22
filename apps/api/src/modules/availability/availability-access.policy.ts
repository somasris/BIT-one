import { ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export const availabilityAccessPolicy = {
  assertCanViewMemberAvailability(
    targetExists: boolean,
    targetMembershipId: string,
    callerMembershipId: string,
    hasAvailabilityRead: boolean,
  ): void {
    if (!targetExists) {
      throw new NotFoundError('Workspace member not found');
    }
    if (targetMembershipId !== callerMembershipId && !hasAvailabilityRead) {
      throw new ForbiddenError('Missing availability:read permission');
    }
  },

  assertCanManageOwnAvailability(hasAvailabilityManageOwn: boolean): void {
    if (!hasAvailabilityManageOwn) {
      throw new ForbiddenError('Missing availability:manage_own permission');
    }
  },

  assertCanModifyException(
    exception: { membershipId: string } | null,
    callerMembershipId: string,
    hasAvailabilityManageOwn: boolean,
  ): void {
    if (!exception) {
      throw new NotFoundError('Availability exception not found');
    }
    if (exception.membershipId !== callerMembershipId) {
      throw new NotFoundError('Availability exception not found');
    }
    if (!hasAvailabilityManageOwn) {
      throw new ForbiddenError('Missing availability:manage_own permission');
    }
  },

  shouldRedactReason(
    targetMembershipId: string,
    callerMembershipId: string,
    isReasonPrivate: boolean,
  ): boolean {
    if (targetMembershipId === callerMembershipId) return false;
    return isReasonPrivate;
  },
};
