import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import { useMobileProjectTimelineQuery } from '../hooks';

export interface ProjectTimelineScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onCreateMilestone: () => void;
  onSelectMilestone: (milestoneId: string) => void;
  onSelectTask: (taskId: string) => void;
}

export function ProjectTimelineScreen({
  workspaceId,
  projectId,
  onBack,
  onCreateMilestone,
  onSelectMilestone,
  onSelectTask,
}: ProjectTimelineScreenProps) {
  const timelineQuery = useMobileProjectTimelineQuery(workspaceId, projectId);
  const canCreate = useMobileHasPermission('milestone:create', 'project', projectId);

  if (timelineQuery.isLoading) {
    return <LoadingState label="Loading project timeline..." />;
  }

  if (timelineQuery.isError || !timelineQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(timelineQuery.error, 'Timeline unavailable.')}
        onRetry={() => void timelineQuery.refetch()}
      />
    );
  }

  const timeline = timelineQuery.data;
  const allowCreate =
    !timeline.project.isArchived &&
    timeline.project.myProjectRole !== 'viewer' &&
    (timeline.project.myProjectRole === 'lead' || canCreate);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{timeline.project.name} Timeline</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <Text style={styles.meta}>
        Overall Progress: {timeline.summary.overallProgressPercent}% · Milestones:{' '}
        {timeline.summary.completedMilestones}/{timeline.summary.totalMilestones}
      </Text>

      {allowCreate ? (
        <Pressable style={authStyles.primaryButton} onPress={onCreateMilestone}>
          <Text style={authStyles.primaryButtonText}>+ New Milestone</Text>
        </Pressable>
      ) : null}

      {timeline.milestones.length === 0 ? (
        <Text style={styles.meta}>No milestones yet.</Text>
      ) : (
        timeline.milestones.map((m) => (
          <Pressable
            key={m.id}
            style={styles.card}
            onPress={() => onSelectMilestone(m.id)}
          >
            <Text style={styles.itemTitle}>{m.title}</Text>
            <Text style={styles.meta}>
              {m.status.replace('_', ' ')} · {m.progress.progressPercent}% (
              {m.progress.completedTaskCount}/{m.progress.totalTaskCount})
            </Text>
            <Text style={styles.meta}>
              {m.startDate ?? 'Unset'} → {m.targetDate ?? 'Unset'}
              {m.hasDateConflict ? ` · ⚠ ${m.outOfBoundsTaskCount} date warning(s)` : ''}
            </Text>
          </Pressable>
        ))
      )}

      {timeline.unassignedTasks.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.itemTitle}>Unassigned Tasks</Text>
          {timeline.unassignedTasks.map((t) => (
            <Pressable key={t.id} onPress={() => onSelectTask(t.id)}>
              <Text style={styles.meta}>
                • {t.title} ({t.status})
              </Text>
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
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  itemTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 13, color: '#475569' },
});
