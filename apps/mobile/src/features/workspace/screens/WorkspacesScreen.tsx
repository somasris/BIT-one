import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { useMobileWorkspaceStore } from '../../../stores/workspace.store';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileMyInvitationsQuery,
  useMobileSwitchWorkspaceMutation,
  useMobileWorkspacesQuery,
} from '../hooks';

export interface WorkspacesScreenProps {
  onBack: () => void;
  onCreate: () => void;
  onAcceptInvitation: () => void;
  onSelectWorkspace: (workspaceId: string) => void;
}

export function WorkspacesScreen({
  onBack,
  onCreate,
  onAcceptInvitation,
  onSelectWorkspace,
}: WorkspacesScreenProps) {
  const workspacesQuery = useMobileWorkspacesQuery(true);
  const myInvitationsQuery = useMobileMyInvitationsQuery();
  const switchMutation = useMobileSwitchWorkspaceMutation();
  const activeWorkspaceId = useMobileWorkspaceStore((s) => s.activeWorkspaceId);

  if (workspacesQuery.isLoading) {
    return <LoadingState label="Loading workspaces..." />;
  }

  if (workspacesQuery.isError) {
    return (
      <ErrorState
        title="Unable to load workspaces"
        message={getMobileErrorMessage(workspacesQuery.error)}
        onRetry={() => void workspacesQuery.refetch()}
      />
    );
  }

  const workspaces = workspacesQuery.data ?? [];
  const pendingInvites = myInvitationsQuery.data ?? [];

  const handleOpen = async (workspaceId: string) => {
    await switchMutation.mutateAsync(workspaceId);
    onSelectWorkspace(workspaceId);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Workspaces</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.actionsRow}>
        <Pressable style={authStyles.primaryButton} onPress={onCreate}>
          <Text style={authStyles.primaryButtonText}>New Workspace</Text>
        </Pressable>
        <Pressable style={authStyles.secondaryButton} onPress={onAcceptInvitation}>
          <Text style={authStyles.secondaryButtonText}>Accept Invitation</Text>
        </Pressable>
      </View>

      {pendingInvites.length > 0 ? (
        <View style={styles.noticeCard}>
          <Text style={styles.noticeTitle}>
            Pending Invitations ({pendingInvites.length})
          </Text>
          {pendingInvites.map((inv) => (
            <Text key={inv.id} style={styles.noticeItem}>
              • {inv.workspaceName} ({inv.roleName})
            </Text>
          ))}
        </View>
      ) : null}

      {workspaces.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.emptyTitle}>No workspaces yet</Text>
          <Text style={styles.emptyText}>
            Create a workspace or accept an invitation token to get started.
          </Text>
        </View>
      ) : (
        workspaces.map((ws) => (
          <View key={ws.id} style={authStyles.card}>
            <Text style={styles.wsName}>{ws.name}</Text>
            <Text style={styles.wsMeta}>
              /{ws.slug} · {ws.status} · {ws.memberCount} members
              {ws.id === activeWorkspaceId ? ' · Active' : ''}
            </Text>
            <Pressable
              style={[authStyles.primaryButton, { marginTop: 10 }]}
              disabled={switchMutation.isPending || ws.status !== 'active'}
              onPress={() => void handleOpen(ws.id)}
            >
              <Text style={authStyles.primaryButtonText}>
                {ws.id === activeWorkspaceId ? 'Open Overview' : 'Switch & Open'}
              </Text>
            </Pressable>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  actionsRow: { gap: 8 },
  noticeCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
    padding: 12,
  },
  noticeTitle: { fontSize: 13, fontWeight: '700', color: '#92400e' },
  noticeItem: { fontSize: 12, color: '#78350f', marginTop: 4 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  emptyText: { fontSize: 13, color: '#64748b', marginTop: 4 },
  wsName: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  wsMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
});
