import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  availabilityApi,
  type AvailabilityConflictsQueryInput,
  type AvailabilityRangeQueryInput,
  type CreateAvailabilityExceptionInput,
  type ReplaceWeeklyScheduleInput,
  type UpdateAvailabilityExceptionInput,
  type WorkspaceAvailabilityCalendarQueryInput,
} from './api';

export function useMyAvailabilityQuery(
  workspaceId: string,
  query: AvailabilityRangeQueryInput = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'me', query],
    queryFn: () => availabilityApi.getMyAvailability(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMemberAvailabilityQuery(
  workspaceId: string,
  membershipId: string,
  query: AvailabilityRangeQueryInput = {},
  enabled = true,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'member', membershipId, query],
    queryFn: () => availabilityApi.getMemberAvailability(workspaceId, membershipId, query),
    enabled: Boolean(workspaceId && membershipId && enabled),
  });
}

export function useWorkspaceAvailabilityCalendarQuery(
  workspaceId: string,
  query: WorkspaceAvailabilityCalendarQueryInput,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'calendar', query],
    queryFn: () => availabilityApi.getWorkspaceCalendar(workspaceId, query),
    enabled: Boolean(workspaceId && query.from && query.to),
  });
}

export function useAvailabilityConflictsQuery(
  workspaceId: string,
  query: AvailabilityConflictsQueryInput,
  enabled = true,
) {
  const hasIds = Array.isArray(query.membershipIds)
    ? query.membershipIds.length > 0
    : Boolean(query.membershipIds);
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'conflicts', query],
    queryFn: () => availabilityApi.checkConflicts(workspaceId, query),
    enabled: Boolean(workspaceId && hasIds && query.from && query.to && enabled),
  });
}

export function useReplaceWeeklyScheduleMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ReplaceWeeklyScheduleInput) =>
      availabilityApi.replaceMyWeeklySchedule(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}

export function useCreateAvailabilityExceptionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAvailabilityExceptionInput) =>
      availabilityApi.createMyException(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}

export function useUpdateAvailabilityExceptionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      exceptionId,
      input,
    }: {
      exceptionId: string;
      input: UpdateAvailabilityExceptionInput;
    }) => availabilityApi.updateMyException(workspaceId, exceptionId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}

export function useDeleteAvailabilityExceptionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (exceptionId: string) =>
      availabilityApi.deleteMyException(workspaceId, exceptionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}
