import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  responsibilitiesApi,
  type AssignResponsibilityInput,
  type CreateResponsibilityInput,
  type EndAssignmentInput,
  type ListResponsibilitiesQuery,
  type TransferResponsibilityInput,
  type UpdateAssignmentInput,
  type UpdateResponsibilityInput,
} from './api';

export function useResponsibilitiesQuery(
  workspaceId: string,
  query: ListResponsibilitiesQuery = {},
) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'responsibilities', 'list', query],
    queryFn: () => responsibilitiesApi.list(workspaceId, query),
    enabled: Boolean(workspaceId),
  });
}

export function useResponsibilityDetailQuery(workspaceId: string, responsibilityId: string) {
  return useQuery({
    queryKey: ['workspace', workspaceId, 'responsibilities', 'detail', responsibilityId],
    queryFn: () => responsibilitiesApi.get(workspaceId, responsibilityId),
    enabled: Boolean(workspaceId && responsibilityId),
  });
}

export function useResponsibilityAssignmentsQuery(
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
      responsibilitiesApi.listAssignments(workspaceId, responsibilityId, includeHistory),
    enabled: Boolean(workspaceId && responsibilityId),
  });
}

export function useMemberResponsibilitiesQuery(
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
      responsibilitiesApi.listMemberResponsibilities(workspaceId, membershipId, includeHistory),
    enabled: Boolean(workspaceId && membershipId),
  });
}

export function useCreateResponsibilityMutation(workspaceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateResponsibilityInput) => responsibilitiesApi.create(workspaceId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useUpdateResponsibilityMutation(workspaceId: string, responsibilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateResponsibilityInput) =>
      responsibilitiesApi.update(workspaceId, responsibilityId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useArchiveResponsibilityMutation(workspaceId: string, responsibilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => responsibilitiesApi.archive(workspaceId, responsibilityId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useUnarchiveResponsibilityMutation(workspaceId: string, responsibilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => responsibilitiesApi.unarchive(workspaceId, responsibilityId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useAssignResponsibilityMutation(workspaceId: string, responsibilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignResponsibilityInput) =>
      responsibilitiesApi.assign(workspaceId, responsibilityId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useUpdateResponsibilityAssignmentMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, body }: { assignmentId: string; body: UpdateAssignmentInput }) =>
      responsibilitiesApi.updateAssignment(workspaceId, responsibilityId, assignmentId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useTransferResponsibilityMutation(workspaceId: string, responsibilityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      body,
    }: {
      assignmentId: string;
      body: TransferResponsibilityInput;
    }) => responsibilitiesApi.transferAssignment(workspaceId, responsibilityId, assignmentId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}

export function useEndResponsibilityAssignmentMutation(
  workspaceId: string,
  responsibilityId: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ assignmentId, body }: { assignmentId: string; body: EndAssignmentInput }) =>
      responsibilitiesApi.endAssignment(workspaceId, responsibilityId, assignmentId, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['workspace', workspaceId, 'responsibilities'] });
    },
  });
}
