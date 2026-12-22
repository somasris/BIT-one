import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  milestonesCalendarApi,
  type CalendarFeedQueryInput,
  type CreateCalendarEventInput,
  type CreateMilestoneInput,
  type ListMilestonesQuery,
  type UpcomingDeadlinesQueryInput,
  type UpdateCalendarEventInput,
  type UpdateMilestoneInput,
} from './api';

export function useWorkspaceMilestonesQuery(
  workspaceId: string,
  query: ListMilestonesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'milestones', 'list', query],
    queryFn: () => milestonesCalendarApi.listWorkspaceMilestones(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useProjectMilestonesQuery(
  workspaceId: string,
  projectId: string,
  query: ListMilestonesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'milestones', 'project', projectId, query],
    queryFn: () => milestonesCalendarApi.listProjectMilestones(workspaceId, projectId, query),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useMilestoneDetailQuery(workspaceId: string, milestoneId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'milestones', 'detail', milestoneId],
    queryFn: () => milestonesCalendarApi.getMilestone(workspaceId, milestoneId),
    enabled: Boolean(workspaceId && milestoneId),
  });
}

export function useProjectTimelineQuery(
  workspaceId: string,
  projectId: string,
  includeArchived = false,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'timeline', projectId, includeArchived],
    queryFn: () => milestonesCalendarApi.getProjectTimeline(workspaceId, projectId, includeArchived),
    enabled: Boolean(workspaceId && projectId),
  });
}

export function useCalendarFeedQuery(workspaceId: string, query: CalendarFeedQueryInput) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'feed', query],
    queryFn: () => milestonesCalendarApi.getCalendarFeed(workspaceId, query),
    enabled: Boolean(workspaceId && query.from && query.to),
  });
}

export function useUpcomingDeadlinesQuery(
  workspaceId: string,
  query: UpcomingDeadlinesQueryInput = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'upcoming', query],
    queryFn: () => milestonesCalendarApi.getUpcomingDeadlines(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useCalendarEventQuery(workspaceId: string, eventId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'calendar', 'event', eventId],
    queryFn: () => milestonesCalendarApi.getCalendarEvent(workspaceId, eventId),
    enabled: Boolean(workspaceId && eventId),
  });
}

export function useCreateMilestoneMutation(workspaceId: string, projectId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateMilestoneInput) =>
      milestonesCalendarApi.createMilestone(workspaceId, projectId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'milestones'] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'timeline', projectId] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useUpdateMilestoneMutation(workspaceId: string, milestoneId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMilestoneInput) =>
      milestonesCalendarApi.updateMilestone(workspaceId, milestoneId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'milestones'] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'timeline'] });
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useMilestoneLifecycleMutation(workspaceId: string, milestoneId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'milestones'] });
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'timeline'] });
    void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
  };
  return {
    complete: useMutation({
      mutationFn: () => milestonesCalendarApi.completeMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    reopen: useMutation({
      mutationFn: () => milestonesCalendarApi.reopenMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    archive: useMutation({
      mutationFn: () => milestonesCalendarApi.archiveMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
    restore: useMutation({
      mutationFn: () => milestonesCalendarApi.restoreMilestone(workspaceId, milestoneId),
      onSuccess: invalidate,
    }),
  };
}

export function useCreateCalendarEventMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCalendarEventInput) =>
      milestonesCalendarApi.createCalendarEvent(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useUpdateCalendarEventMutation(workspaceId: string, eventId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCalendarEventInput) =>
      milestonesCalendarApi.updateCalendarEvent(workspaceId, eventId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}

export function useDeleteCalendarEventMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) =>
      milestonesCalendarApi.deleteCalendarEvent(workspaceId, eventId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'calendar'] });
    },
  });
}
