import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileHasPermission } from '../../rbac/hooks';
import {
  useMobileArchiveGroupMutation,
  useMobileGroupDetailQuery,
  useMobileJoinGroupMutation,
  useMobileLeaveGroupMutation,
  useMobileUnarchiveGroupMutation,
} from '../hooks';

export interface GroupDetailScreenProps {
  workspaceId: string;
  groupId: string;
  onBack: () => void;
  onMembers: () => void;
  onEdit: () => void;
}

export function GroupDetailScreen({
  workspaceId,
  groupId,
  onBack,
  onMembers,
  onEdit,
}: GroupDetailScreenProps) {
  const groupQuery = useMobileGroupDetailQuery(workspaceId, groupId);
  const joinMutation = useMobileJoinGroupMutation(workspaceId, groupId);
  const leaveMutation = useMobileLeaveGroupMutation(workspaceId, groupId);
  const archiveMutation = useMobileArchiveGroupMutation(workspaceId, groupId);
  const unarchiveMutation = useMobileUnarchiveGroupMutation(workspaceId, groupId);

  const hasGroupUpdate = useMobileHasPermission('group:update', 'workspace', workspaceId);
  const canSelfJoinByRole = useMobileHasPermission('task:create', 'workspace', workspaceId);

  if (groupQuery.isLoading) {
    return <LoadingState label="Loading group..." />;
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <ErrorState
        title="Group not found or access denied"
        message={
          groupQuery.isError ? getMobileErrorMessage(groupQuery.error) : 'Group unavailable.'
        }
        onRetry={onBack}
      />
    );
  }

  const group = groupQuery.data;
  const isArchived = group.status === 'archived';
  const canEdit = group.myGroupRole === 'leader' || hasGroupUpdate;
  const actionError =
    joinMutation.error ??
    leaveMutation.error ??
    archiveMutation.error ??
    unarchiveMutation.error;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={authStyles.card}>
        <Text style={styles.slug}>
          /{group.slug} · {group.visibility} · {group.status}
        </Text>
        <Text style={styles.title}>{group.name}</Text>
        {group.description ? <Text style={styles.desc}>{group.description}</Text> : null}
        <Text style={styles.meta}>
          {group.memberCount} members · {group.leaderCount} leaders
          {group.myGroupRole ? ` · Your role: ${group.myGroupRole}` : ''}
        </Text>

        {actionError ? (
          <Text style={authStyles.fieldError}>{getMobileErrorMessage(actionError)}</Text>
        ) : null}

        <View style={styles.actions}>
          <Pressable style={authStyles.primaryButton} onPress={onMembers}>
            <Text style={authStyles.primaryButtonText}>Group Members</Text>
          </Pressable>

          {!isArchived &&
          group.visibility === 'public' &&
          group.myGroupRole === null &&
          canSelfJoinByRole ? (
            <Pressable
              style={authStyles.primaryButton}
              disabled={joinMutation.isPending}
              onPress={() => void joinMutation.mutateAsync()}
            >
              <Text style={authStyles.primaryButtonText}>Join Group</Text>
            </Pressable>
          ) : null}

          {!isArchived && group.myGroupRole !== null ? (
            <Pressable
              style={authStyles.secondaryButton}
              disabled={leaveMutation.isPending}
              onPress={() => void leaveMutation.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Leave Group</Text>
            </Pressable>
          ) : null}

          {canEdit ? (
            <Pressable style={authStyles.secondaryButton} onPress={onEdit}>
              <Text style={authStyles.secondaryButtonText}>Edit Group</Text>
            </Pressable>
          ) : null}

          <MobileCan permission="group:delete" scopeType="workspace" scopeId={workspaceId}>
            {isArchived ? (
              <Pressable
                style={authStyles.secondaryButton}
                disabled={unarchiveMutation.isPending}
                onPress={() => void unarchiveMutation.mutateAsync()}
              >
                <Text style={authStyles.secondaryButtonText}>Unarchive Group</Text>
              </Pressable>
            ) : (
              <Pressable
                style={authStyles.secondaryButton}
                disabled={archiveMutation.isPending}
                onPress={() => void archiveMutation.mutateAsync()}
              >
                <Text style={authStyles.secondaryButtonText}>Archive Group</Text>
              </Pressable>
            )}
          </MobileCan>

          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>All Groups</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#f8fafc', flexGrow: 1, justifyContent: 'center' },
  slug: { fontSize: 12, fontWeight: '600', color: '#64748b' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 2 },
  desc: { fontSize: 14, color: '#475569', marginTop: 6 },
  meta: { fontSize: 12, color: '#64748b', marginTop: 8 },
  actions: { marginTop: 18, gap: 10 },
});
