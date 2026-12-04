import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ProjectMemberRole } from '@bitone/types';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobilePeopleDirectoryQuery } from '../../people-groups/hooks';
import { useMobileHasPermission } from '../../rbac/hooks';
import {
  useMobileAddProjectMemberMutation,
  useMobileLeaveProjectMutation,
  useMobileProjectDetailQuery,
  useMobileProjectMembersQuery,
  useMobileRemoveProjectMemberMutation,
  useMobileUpdateProjectMemberRoleMutation,
} from '../hooks';

export interface ProjectMembersScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onSelectPerson: (membershipId: string) => void;
  onLeftProject: () => void;
}

export function ProjectMembersScreen({
  workspaceId,
  projectId,
  onBack,
  onSelectPerson,
  onLeftProject,
}: ProjectMembersScreenProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const projectQuery = useMobileProjectDetailQuery(workspaceId, projectId);
  const membersQuery = useMobileProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const peopleQuery = useMobilePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 50 });

  const addMutation = useMobileAddProjectMemberMutation(workspaceId, projectId);
  const updateRoleMutation = useMobileUpdateProjectMemberRoleMutation(workspaceId, projectId);
  const removeMutation = useMobileRemoveProjectMemberMutation(workspaceId, projectId);
  const leaveMutation = useMobileLeaveProjectMutation(workspaceId, projectId);

  const canManageWorkspace = useMobileHasPermission('project:manage_members', 'project', projectId);

  if (projectQuery.isLoading || membersQuery.isLoading) {
    return <LoadingState label="Loading project members..." />;
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  const project = projectQuery.data.project;
  const members = membersQuery.data?.items ?? [];
  const activeIds = new Set(members.map((m) => m.membershipId));
  const canManage = !project.isArchived && (project.myProjectRole === 'lead' || canManageWorkspace);

  const handleAdd = async (membershipId: string) => {
    setErrorMsg(null);
    try {
      await addMutation.mutateAsync({ membershipId, role: 'member' });
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to add member.'));
    }
  };

  const handleCycleRole = async (membershipId: string, currentRole: string) => {
    const nextRole: ProjectMemberRole =
      currentRole === 'member' ? 'lead' : currentRole === 'lead' ? 'viewer' : 'member';
    setErrorMsg(null);
    try {
      await updateRoleMutation.mutateAsync({ membershipId, input: { role: nextRole } });
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to change role.'));
    }
  };

  const handleRemove = async (membershipId: string) => {
    setErrorMsg(null);
    try {
      await removeMutation.mutateAsync(membershipId);
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to remove member.'));
    }
  };

  const handleLeave = async () => {
    setErrorMsg(null);
    try {
      await leaveMutation.mutateAsync();
      onLeftProject();
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to leave project.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Project Members</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {project.myProjectRole && !project.isArchived ? (
        <Pressable
          style={authStyles.secondaryButton}
          disabled={leaveMutation.isPending}
          onPress={() => void handleLeave()}
        >
          <Text style={authStyles.secondaryButtonText}>Leave Project</Text>
        </Pressable>
      ) : null}

      {members.map((m) => (
        <View key={m.id} style={styles.card}>
          <Pressable onPress={() => onSelectPerson(m.membershipId)}>
            <Text style={styles.name}>{m.displayName}</Text>
            <Text style={styles.meta}>
              {m.email} · {m.role}
              {project.owner?.membershipId === m.membershipId ? ' · Owner' : ''}
            </Text>
          </Pressable>
          {canManage ? (
            <View style={styles.rowActions}>
              <Pressable
                style={styles.smallBtn}
                onPress={() => void handleCycleRole(m.membershipId, m.role)}
              >
                <Text style={styles.smallBtnText}>Cycle Role</Text>
              </Pressable>
              <Pressable
                style={[styles.smallBtn, styles.dangerBtn]}
                onPress={() => void handleRemove(m.membershipId)}
              >
                <Text style={styles.dangerText}>Remove</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ))}

      {canManage ? (
        <View style={styles.addSection}>
          <Text style={styles.sectionTitle}>Add Workspace Member</Text>
          {(peopleQuery.data?.items ?? [])
            .filter((p) => !activeIds.has(p.membershipId))
            .slice(0, 10)
            .map((p) => (
              <Pressable
                key={p.membershipId}
                style={styles.addRow}
                onPress={() => void handleAdd(p.membershipId)}
              >
                <Text style={styles.name}>{p.displayName}</Text>
                <Text style={styles.addAction}>+ Add</Text>
              </Pressable>
            ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  card: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 8,
  },
  name: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
  rowActions: { flexDirection: 'row', gap: 8 },
  smallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  smallBtnText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  dangerBtn: { borderColor: '#fecaca', backgroundColor: '#fef2f2' },
  dangerText: { fontSize: 12, fontWeight: '600', color: '#b91c1c' },
  addSection: { marginTop: 8, gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  addAction: { fontSize: 13, fontWeight: '600', color: '#2563eb' },
  errorText: { color: '#b91c1c', fontSize: 13 },
});
