import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  mobileResponsibilitiesApi,
  type MobileAssignResponsibilityInput,
  type MobileCreateResponsibilityInput,
  type MobileEndAssignmentInput,
  type MobileListResponsibilitiesQuery,
  type MobileTransferResponsibilityInput,
  type MobileUpdateResponsibilityInput,
} from './api';

export function useMobileResponsibilitiesQuery(
  workspaceId: string,
  query: MobileListResponsibilitiesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'responsibilities', 'list', query],
    queryFn: () => mobileResponsibilitiesApi.list(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useMobileResponsibilityDetailQuery(workspaceId: string, responsibilityId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'responsibilities', 'detail', responsibilityId],
    queryFn: () => mobileResponsibilitiesApi.get(workspaceId, responsibilityId),
    enabled: Boolean(workspaceId && responsibilityId),
  });
}

export function useMobileResponsibilityAssignmentsQuery(
  workspaceId: string,
  responsibilityId: string,
  includeHistory = false,
) {
  return useQuery({
    queryKey: [
      'workspace',
      workspaceId,
      'responsibilities',
      'assignments',
      responsibilityId,
      includeHistory,
    ],
    queryFn: () =>
      mobileResponsibilitiesApi.listAssignments(workspaceId, responsibilityId, includeHistory),
    enabled: Boolean(workspaceId && responsibilityId),
  });
}

export function useMobileMemberResponsibilitiesQuery(
  workspaceId: string,
  membershipId: string,
  includeHistory = false,
) {
  return useQuery({
    queryKey: [
      'workspace',
      workspaceId,
      'responsibilities',
      'member',
      membershipId,
      includeHistory,
    ],
    queryFn: () =>
      mobileResponsibilitiesApi.listMemberResponsibilities(
        workspaceId,
        membershipId,
        includeHistory,
      ),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useMobileCreateResponsibilityMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MobileCreateResponsibilityInput) =>
      mobileResponsibilitiesApi.create(workspaceId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileUpdateResponsibilityMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MobileUpdateResponsibilityInput) =>
      mobileResponsibilitiesApi.update(workspaceId, responsibilityId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileArchiveResponsibilityMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileResponsibilitiesApi.archive(workspaceId, responsibilityId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileUnarchiveResponsibilityMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => mobileResponsibilitiesApi.unarchive(workspaceId, responsibilityId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileAssignResponsibilityMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MobileAssignResponsibilityInput) =>
      mobileResponsibilitiesApi.assign(workspaceId, responsibilityId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileTransferResponsibilityMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      body,
    }: {
      assignmentId: string;
      body: MobileTransferResponsibilityInput;
    }) =>
      mobileResponsibilitiesApi.transferAssignment(
        workspaceId,
        responsibilityId,
        assignmentId,
        body,
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useMobileEndResponsibilityAssignmentMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      body,
    }: {
      assignmentId: string;
      body: MobileEndAssignmentInput;
    }) =>
      mobileResponsibilitiesApi.endAssignment(workspaceId, responsibilityId, assignmentId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}
