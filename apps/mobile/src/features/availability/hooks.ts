import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileAvailabilityApi,
  type AvailabilityRangeQueryInput,
  type CreateAvailabilityExceptionInput,
  type ReplaceWeeklyScheduleInput,
  type WorkspaceAvailabilityCalendarQueryInput,
} from './api';

export function useMobileMyAvailabilityQuery(
  workspaceId: string,
  query: AvailabilityRangeQueryInput = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'me', query],
    queryFn: () => mobileAvailabilityApi.getMyAvailability(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileMemberAvailabilityQuery(
  workspaceId: string,
  membershipId: string,
  query: AvailabilityRangeQueryInput = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'member', membershipId, query],
    queryFn: () => mobileAvailabilityApi.getMemberAvailability(workspaceId, membershipId, query),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useMobileWorkspaceAvailabilityCalendarQuery(
  workspaceId: string,
  query: WorkspaceAvailabilityCalendarQueryInput,
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'availability', 'calendar', query],
    queryFn: () => mobileAvailabilityApi.getWorkspaceCalendar(workspaceId, query),
    enabled: Boolean(workspaceId && query.from && query.to),
  });
}

export function useMobileReplaceWeeklyScheduleMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ReplaceWeeklyScheduleInput) =>
      mobileAvailabilityApi.replaceMyWeeklySchedule(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}

export function useMobileCreateAvailabilityExceptionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAvailabilityExceptionInput) =>
      mobileAvailabilityApi.createMyException(workspaceId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}

export function useMobileDeleteAvailabilityExceptionMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (exceptionId: string) =>
      mobileAvailabilityApi.deleteMyException(workspaceId, exceptionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'availability'] });
    },
  });
}
