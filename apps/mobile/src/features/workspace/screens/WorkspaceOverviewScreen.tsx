import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileWorkspaceDetailQuery } from '../hooks';

export interface WorkspaceOverviewScreenProps {
  workspaceId: string;
  onBack: () => void;
  onPeople: () => void;
  onGroups: () => void;
  onProjects: () => void;
  onMyTasks: () => void;
  onCalendar: () => void;
  onMilestones: () => void;
  onAvailability: () => void;
  onCommunication: () => void;
  onResponsibilities: () => void;
  onMembers: () => void;
  onInvitations: () => void;
  onSettings: () => void;
}

export function WorkspaceOverviewScreen({
  workspaceId,
  onBack,
  onPeople,
  onGroups,
  onProjects,
  onMyTasks,
  onCalendar,
  onMilestones,
  onAvailability,
  onCommunication,
  onResponsibilities,
  onMembers,
  onInvitations,
  onSettings,
}: WorkspaceOverviewScreenProps) {
  const detailQuery = useMobileWorkspaceDetailQuery(workspaceId);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading workspace..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Workspace access denied or unavailable"
        message={
          detailQuery.isError
            ? getMobileErrorMessage(detailQuery.error)
            : 'You do not have access to this workspace.'
        }
        onRetry={onBack}
      />
    );
  }

  const ws = detailQuery.data;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={authStyles.card}>
        <Text style={styles.slug}>/{ws.slug}</Text>
        <Text style={styles.title}>{ws.name}</Text>
        {ws.description ? <Text style={styles.desc}>{ws.description}</Text> : null}
        <Text style={styles.meta}>
          Status: {ws.status} · {ws.memberCount} active members · {ws.settings?.timezone ?? 'UTC'}
        </Text>

        <View style={styles.actions}>
          <Pressable style={authStyles.primaryButton} onPress={onPeople}>
            <Text style={authStyles.primaryButtonText}>People</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onGroups}>
            <Text style={authStyles.primaryButtonText}>Groups</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onProjects}>
            <Text style={authStyles.primaryButtonText}>Projects</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onMyTasks}>
            <Text style={authStyles.primaryButtonText}>My Tasks</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onCalendar}>
            <Text style={authStyles.primaryButtonText}>Calendar</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onMilestones}>
            <Text style={authStyles.primaryButtonText}>Milestones</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onAvailability}>
            <Text style={authStyles.primaryButtonText}>Availability</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onCommunication}>
            <Text style={authStyles.primaryButtonText}>Communication</Text>
          </Pressable>

          <Pressable style={authStyles.primaryButton} onPress={onResponsibilities}>
            <Text style={authStyles.primaryButtonText}>Responsibilities</Text>
          </Pressable>

          <Pressable style={authStyles.secondaryButton} onPress={onMembers}>
            <Text style={authStyles.secondaryButtonText}>Members</Text>
          </Pressable>

          <MobileCan
            permission="workspace:manage_members"
            scopeType="workspace"
            scopeId={workspaceId}
          >
            <Pressable style={authStyles.secondaryButton} onPress={onInvitations}>
              <Text style={authStyles.secondaryButtonText}>Invitations</Text>
            </Pressable>
          </MobileCan>

          <MobileCan permission="workspace:update" scopeType="workspace" scopeId={workspaceId}>
            <Pressable style={authStyles.secondaryButton} onPress={onSettings}>
              <Text style={authStyles.secondaryButtonText}>Workspace Settings</Text>
            </Pressable>
          </MobileCan>

          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>All Workspaces</Text>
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
