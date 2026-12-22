import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import { useMobileProjectDetailQuery } from '../hooks';

export interface ProjectOverviewScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onMembers: () => void;
  onTasks: () => void;
  onTimeline: () => void;
  onResponsibilities: () => void;
  onEdit: () => void;
}

export function ProjectOverviewScreen({
  workspaceId,
  projectId,
  onBack,
  onMembers,
  onTasks,
  onTimeline,
  onResponsibilities,
  onEdit,
}: ProjectOverviewScreenProps) {
  const projectQuery = useMobileProjectDetailQuery(workspaceId, projectId);
  const canUpdate = useMobileHasPermission('project:update', 'project', projectId);

  if (projectQuery.isLoading) {
    return <LoadingState label="Loading project..." />;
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
  const canEdit = !project.isArchived && (project.myProjectRole === 'lead' || canUpdate);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{project.name}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {project.isArchived ? (
        <View style={styles.archivedBanner}>
          <Text style={styles.archivedText}>
            Archived (read-only) · Status: {project.status.replace('_', ' ')}
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.meta}>
          Status: {project.status.replace('_', ' ')} · Visibility: {project.visibility}
        </Text>
        <Text style={styles.body}>{project.description || 'No description provided.'}</Text>
        <Text style={styles.meta}>
          Owner: {project.owner ? project.owner.displayName : 'Unassigned'}
        </Text>
        <Text style={styles.meta}>
          Start: {project.startDate ?? 'Not set'} · Target: {project.targetDate ?? 'Not set'}
        </Text>
        {project.completedAt ? (
          <Text style={styles.meta}>Completed: {project.completedAt.slice(0, 10)}</Text>
        ) : null}
        {project.inChargeSummary ? (
          <Text style={styles.meta}>In-Charge: {project.inChargeSummary.displayName}</Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable style={authStyles.primaryButton} onPress={onMembers}>
          <Text style={authStyles.primaryButtonText}>Members ({project.memberCount})</Text>
        </Pressable>
        <Pressable style={authStyles.primaryButton} onPress={onTasks}>
          <Text style={authStyles.primaryButtonText}>Tasks</Text>
        </Pressable>
        <Pressable style={authStyles.primaryButton} onPress={onTimeline}>
          <Text style={authStyles.primaryButtonText}>Timeline & Milestones</Text>
        </Pressable>
        <Pressable style={authStyles.primaryButton} onPress={onResponsibilities}>
          <Text style={authStyles.primaryButtonText}>
            Responsibilities ({project.responsibilityCount})
          </Text>
        </Pressable>
        {canEdit || project.isArchived ? (
          <Pressable style={authStyles.secondaryButton} onPress={onEdit}>
            <Text style={authStyles.secondaryButtonText}>
              {project.isArchived ? 'Manage Archival' : 'Edit Project'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a', flex: 1 },
  archivedBanner: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  archivedText: { fontSize: 12, color: '#92400e', fontWeight: '600' },
  card: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 8,
  },
  body: { fontSize: 14, color: '#1e293b' },
  meta: { fontSize: 12, color: '#475569' },
  actions: { gap: 10 },
});
