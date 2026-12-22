import type { ProjectMemberRole } from '@bitone/types';
import { ConflictError, ForbiddenError, NotFoundError } from '../../errors/app-error.js';

export interface CalendarEventAccessSubject {
  scopeType: string;
  visibility: string;
  ownerMembershipId: string | null;
  projectVisibility: string | null;
  projectArchivedAt: Date | null;
  myProjectRole: ProjectMemberRole | null;
}

export const calendarAccessPolicy = {
  canViewEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarRead: boolean,
  ): boolean {
    if (!event) return false;

    // Private project isolation (OD-7.1 / OD-9.6)
    if (
      event.scopeType === 'project' &&
      event.projectVisibility === 'private' &&
      event.myProjectRole === null
    ) {
      return false;
    }

    // Private event isolation (OD-9.6): strictly creator/owner only
    if (event.visibility === 'private') {
      return event.ownerMembershipId === callerMembershipId;
    }

    return hasCalendarRead || event.myProjectRole !== null;
  },

  assertCanViewEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarRead: boolean,
  ): void {
    if (!this.canViewEvent(event, callerMembershipId, hasCalendarRead)) {
      throw new NotFoundError('Calendar event not found');
    }
  },

  canEditEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarUpdate: boolean,
  ): boolean {
    if (!event) return false;
    if (!this.canViewEvent(event, callerMembershipId, true)) return false;
    if (event.scopeType === 'project' && event.projectArchivedAt !== null) return false;
    if (event.scopeType === 'project' && event.myProjectRole === 'viewer') return false;

    if (event.visibility === 'private') {
      return event.ownerMembershipId === callerMembershipId;
    }

    return (
      event.ownerMembershipId === callerMembershipId ||
      event.myProjectRole === 'lead' ||
      hasCalendarUpdate
    );
  },

  canDeleteEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarDelete: boolean,
  ): boolean {
    if (!event) return false;
    if (!this.canViewEvent(event, callerMembershipId, true)) return false;
    if (event.scopeType === 'project' && event.projectArchivedAt !== null) return false;
    if (event.scopeType === 'project' && event.myProjectRole === 'viewer') return false;

    if (event.visibility === 'private') {
      return event.ownerMembershipId === callerMembershipId;
    }

    return (
      event.ownerMembershipId === callerMembershipId ||
      event.myProjectRole === 'lead' ||
      hasCalendarDelete
    );
  },

  assertCanUpdateEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarUpdate: boolean,
  ): void {
    this.assertCanViewEvent(event, callerMembershipId, true);
    if (!event) return;
    if (event.scopeType === 'project' && event.projectArchivedAt !== null) {
      throw new ConflictError('Archived projects are read-only; cannot update calendar events');
    }
    if (event.scopeType === 'project' && event.myProjectRole === 'viewer') {
      throw new ForbiddenError('Project viewers have read-only access and cannot update events');
    }
    if (!this.canEditEvent(event, callerMembershipId, hasCalendarUpdate)) {
      throw new ForbiddenError('Missing permission to update this calendar event');
    }
  },

  assertCanDeleteEvent(
    event: CalendarEventAccessSubject | null,
    callerMembershipId: string,
    hasCalendarDelete: boolean,
  ): void {
    this.assertCanViewEvent(event, callerMembershipId, true);
    if (!event) return;
    if (event.scopeType === 'project' && event.projectArchivedAt !== null) {
      throw new ConflictError('Archived projects are read-only; cannot delete calendar events');
    }
    if (event.scopeType === 'project' && event.myProjectRole === 'viewer') {
      throw new ForbiddenError('Project viewers have read-only access and cannot delete events');
    }
    if (!this.canDeleteEvent(event, callerMembershipId, hasCalendarDelete)) {
      throw new ForbiddenError('Missing permission to delete this calendar event');
    }
  },
};
