import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileMilestonesCalendarApi,
  type CalendarFeedQueryInput,
  type CreateCalendarEventInput,
  type CreateMilestoneInput,
  type ListMilestonesQuery,
  type UpcomingDeadlinesQueryInput,
} from './api';

export function useMobileWorkspaceMilestonesQuery(
  workspaceId: string,
  query: ListMilestonesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'milestones', 'list', query],
    queryFn: () => mobileMilestonesCalendarApi.listWorkspaceMilestones(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileMilestoneDetailQuery(workspaceId: string, milestoneId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'milestones', 'detail', milestoneId],
    queryFn: () => mobileMilestonesCalendarApi.getMilestone(workspaceId, milestoneId),
    enabled: Boolean(workspaceId && milestoneId),
  });
}

export function useMobileProjectTimelineQuery(
  workspaceId: string,
  projectId: string,
  includeArchived = false,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'timeline', projectId, includeArchived],
    queryFn: () =>
      mobileMilestonesCalendarApi.getProjectTimeline(workspaceId, projectId, includeArchived),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMobileCalendarFeedQuery(workspaceId: string, query: CalendarFeedQueryInput) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'feed', query],
    queryFn: () => mobileMilestonesCalendarApi.getCalendarFeed(workspaceId, query),
    enabled: Boolean(workspaceId && query.from && query.to),
  });
}

export function useMobileUpcomingDeadlinesQuery(
  workspaceId: string,
  query: UpcomingDeadlinesQueryInput = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'upcoming', query],
    queryFn: () => mobileMilestonesCalendarApi.getUpcomingDeadlines(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileCalendarEventQuery(workspaceId: string, eventId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'event', eventId],
    queryFn: () => mobileMilestonesCalendarApi.getCalendarEvent(workspaceId, eventId),
    enabled: Boolean(workspaceId && eventId),
  });
}

export function useMobileCreateMilestoneMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMilestoneInput) =>
      mobileMilestonesCalendarApi.createMilestone(workspaceId, projectId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'milestones'] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'timeline', projectId] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useMobileMilestoneLifecycleMutation(workspaceId: string, milestoneId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'milestones'] });
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'timeline'] });
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
  };
  return {
    complete: useMutation({
      mutationFn: () => mobileMilestonesCalendarApi.completeMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    reopen: useMutation({
      mutationFn: () => mobileMilestonesCalendarApi.reopenMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    archive: useMutation({
      mutationFn: () => mobileMilestonesCalendarApi.archiveMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    restore: useMutation({
      mutationFn: () => mobileMilestonesCalendarApi.restoreMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
  };
}

export function useMobileCreateCalendarEventMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCalendarEventInput) =>
      mobileMilestonesCalendarApi.createCalendarEvent(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useMobileDeleteCalendarEventMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      mobileMilestonesCalendarApi.deleteCalendarEvent(workspaceId, eventId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}
