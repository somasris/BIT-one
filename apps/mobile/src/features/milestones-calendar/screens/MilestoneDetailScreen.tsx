import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import { useMobileMilestoneDetailQuery, useMobileMilestoneLifecycleMutation } from '../hooks';

export interface MilestoneDetailScreenProps {
  workspaceId: string;
  milestoneId: string;
  onBack: () => void;
  onSelectTask: (taskId: string) => void;
}

export function MilestoneDetailScreen({
  workspaceId,
  milestoneId,
  onBack,
  onSelectTask,
}: MilestoneDetailScreenProps) {
  const milestoneQuery = useMobileMilestoneDetailQuery(workspaceId, milestoneId);
  const lifecycle = useMobileMilestoneLifecycleMutation(workspaceId, milestoneId);
  const milestone = milestoneQuery.data;

  const canUpdate = useMobileHasPermission(
    'milestone:update',
    'project',
    milestone?.projectId ?? null,
  );
  const canDelete = useMobileHasPermission(
    'milestone:delete',
    'project',
    milestone?.projectId ?? null,
  );

  if (milestoneQuery.isLoading) {
    return <LoadingState label="Loading milestone..." />;
  }

  if (milestoneQuery.isError || !milestone) {
    return (
      <ErrorState
        message={getMobileErrorMessage(milestoneQuery.error, 'Milestone not found.')}
        onRetry={() => void milestoneQuery.refetch()}
      />
    );
  }

  const isLead = milestone.project.myProjectRole === 'lead';
  const isViewer = milestone.project.myProjectRole === 'viewer';
  const allowEdit =
    !milestone.isArchived && !milestone.project.isArchived && !isViewer && (isLead || canUpdate);
  const allowArchive = !milestone.project.isArchived && !isViewer && (isLead || canDelete);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{milestone.title}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.meta}>
          {milestone.project.name} · {milestone.status.replace('_', ' ')}
          {milestone.isArchived ? ' · Archived' : ''}
        </Text>
        <Text style={styles.meta}>
          Progress: {milestone.progress.progressPercent}% ({milestone.progress.completedTaskCount}/
          {milestone.progress.totalTaskCount} tasks)
        </Text>
        <Text style={styles.meta}>
          {milestone.startDate ?? 'Unset'} → {milestone.targetDate ?? 'Unset'}
        </Text>
        <Text style={styles.body}>{milestone.description || 'No description provided.'}</Text>
      </View>

      <View style={styles.row}>
        {allowEdit && milestone.status !== 'completed' ? (
          <Pressable
            style={authStyles.primaryButton}
            onPress={() => void lifecycle.complete.mutateAsync()}
          >
            <Text style={authStyles.primaryButtonText}>Complete</Text>
          </Pressable>
        ) : null}
        {allowEdit && milestone.status === 'completed' ? (
          <Pressable
            style={authStyles.secondaryButton}
            onPress={() => void lifecycle.reopen.mutateAsync()}
          >
            <Text style={authStyles.secondaryButtonText}>Reopen</Text>
          </Pressable>
        ) : null}
        {allowArchive ? (
          milestone.isArchived ? (
            <Pressable
              style={authStyles.secondaryButton}
              onPress={() => void lifecycle.restore.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Restore</Text>
            </Pressable>
          ) : (
            <Pressable
              style={authStyles.secondaryButton}
              onPress={() => void lifecycle.archive.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Archive</Text>
            </Pressable>
          )
        ) : null}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Linked Tasks ({milestone.tasks.length})</Text>
        {milestone.tasks.length === 0 ? (
          <Text style={styles.meta}>No tasks linked yet.</Text>
        ) : (
          milestone.tasks.map((t) => (
            <Pressable key={t.id} onPress={() => onSelectTask(t.id)} style={styles.taskRow}>
              <Text style={styles.taskTitle}>{t.title}</Text>
              <Text style={styles.meta}>
                {t.status} · {t.dueDate ?? 'No due'}
                {t.isOutOfMilestoneBounds ? ' · ⚠ Date warning' : ''}
              </Text>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  meta: { fontSize: 13, color: '#475569' },
  body: { fontSize: 14, color: '#0f172a' },
  taskRow: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  taskTitle: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
});
