import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import {
  useMobileLeaveWorkspaceMutation,
  useMobileRemoveMemberMutation,
  useMobileUpdateMembershipStatusMutation,
  useMobileWorkspaceMembersQuery,
} from '../hooks';

export interface WorkspaceMembersScreenProps {
  workspaceId: string;
  onBack: () => void;
  onLeftWorkspace: () => void;
  onSelectMember?: (membershipId: string) => void;
}

export function WorkspaceMembersScreen({
  workspaceId,
  onBack,
  onLeftWorkspace,
  onSelectMember,
}: WorkspaceMembersScreenProps) {
  const currentUser = useMobileAuthStore((s) => s.user);
  const membersQuery = useMobileWorkspaceMembersQuery(workspaceId);
  const statusMutation = useMobileUpdateMembershipStatusMutation(workspaceId);
  const removeMutation = useMobileRemoveMemberMutation(workspaceId);
  const leaveMutation = useMobileLeaveWorkspaceMutation(workspaceId);

  if (membersQuery.isLoading) {
    return <LoadingState label="Loading members..." />;
  }

  if (membersQuery.isError || !membersQuery.data) {
    return (
      <ErrorState
        title="Unable to load members"
        message={
          membersQuery.isError ? getMobileErrorMessage(membersQuery.error) : 'Access denied.'
        }
        onRetry={onBack}
      />
    );
  }

  const handleLeave = async () => {
    await leaveMutation.mutateAsync();
    onLeftWorkspace();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Members</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <Pressable
        style={authStyles.secondaryButton}
        disabled={leaveMutation.isPending}
        onPress={() => void handleLeave()}
      >
        <Text style={authStyles.secondaryButtonText}>Leave Workspace</Text>
      </Pressable>

      {statusMutation.isError || removeMutation.isError || leaveMutation.isError ? (
        <Text style={authStyles.fieldError}>
          {getMobileErrorMessage(
            statusMutation.error ?? removeMutation.error ?? leaveMutation.error,
          )}
        </Text>
      ) : null}

      {membersQuery.data.map((m) => (
        <View key={m.id} style={authStyles.card}>
          <Pressable onPress={() => onSelectMember?.(m.id)}>
            <Text style={styles.name}>{m.displayName}</Text>
          </Pressable>
          <Text style={styles.meta}>
            {m.email} · {m.status}
          </Text>
          <Text style={styles.roles}>
            Roles: {m.roles.length > 0 ? m.roles.map((r) => r.roleName).join(', ') : 'None'}
          </Text>

          {m.userId !== currentUser?.id ? (
            <MobileCan
              permission="workspace:manage_members"
              scopeType="workspace"
              scopeId={workspaceId}
            >
              <View style={styles.memberActions}>
                <Pressable
                  style={authStyles.secondaryButton}
                  onPress={() =>
                    void statusMutation.mutateAsync({
                      membershipId: m.id,
                      input: { status: m.status === 'active' ? 'suspended' : 'active' },
                    })
                  }
                >
                  <Text style={authStyles.secondaryButtonText}>
                    {m.status === 'active' ? 'Suspend' : 'Reactivate'}
                  </Text>
                </Pressable>
                <Pressable
                  style={authStyles.secondaryButton}
                  onPress={() => void removeMutation.mutateAsync(m.id)}
                >
                  <Text style={authStyles.secondaryButtonText}>Remove</Text>
                </Pressable>
              </View>
            </MobileCan>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  name: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  roles: { fontSize: 12, color: '#334155', marginTop: 4 },
  memberActions: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
