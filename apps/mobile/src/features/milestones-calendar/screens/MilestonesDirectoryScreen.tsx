import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileWorkspaceMilestonesQuery } from '../hooks';

export interface MilestonesDirectoryScreenProps {
  workspaceId: string;
  onBack: () => void;
  onSelectMilestone: (milestoneId: string) => void;
}

export function MilestonesDirectoryScreen({
  workspaceId,
  onBack,
  onSelectMilestone,
}: MilestonesDirectoryScreenProps) {
  const milestonesQuery = useMobileWorkspaceMilestonesQuery(workspaceId, {
    archived: 'active',
    limit: 50,
  });

  if (milestonesQuery.isLoading) {
    return <LoadingState label="Loading milestones..." />;
  }

  if (milestonesQuery.isError || !milestonesQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(milestonesQuery.error, 'Failed to load milestones.')}
        onRetry={() => void milestonesQuery.refetch()}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Milestones</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {milestonesQuery.data.items.length === 0 ? (
        <Text style={styles.meta}>No active milestones found.</Text>
      ) : (
        milestonesQuery.data.items.map((m) => (
          <Pressable
            key={m.id}
            style={styles.card}
            onPress={() => onSelectMilestone(m.id)}
          >
            <Text style={styles.itemTitle}>{m.title}</Text>
            <Text style={styles.meta}>
              {m.project.name} · {m.status.replace('_', ' ')} · {m.progress.progressPercent}%
            </Text>
            <Text style={styles.meta}>Target: {m.targetDate ?? 'Unset'}</Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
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
