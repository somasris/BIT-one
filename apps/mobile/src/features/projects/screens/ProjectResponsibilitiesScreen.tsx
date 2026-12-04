import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileResponsibilitiesQuery } from '../../responsibilities/hooks';

export interface ProjectResponsibilitiesScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onSelectResponsibility: (responsibilityId: string) => void;
}

export function ProjectResponsibilitiesScreen({
  workspaceId,
  projectId,
  onBack,
  onSelectResponsibility,
}: ProjectResponsibilitiesScreenProps) {
  const responsibilitiesQuery = useMobileResponsibilitiesQuery(workspaceId, {
    scopeType: 'project',
    scopeId: projectId,
    limit: 50,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Project Responsibilities</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {responsibilitiesQuery.isLoading ? (
        <LoadingState label="Loading responsibilities..." />
      ) : responsibilitiesQuery.isError ? (
        <ErrorState
          message={getMobileErrorMessage(
            responsibilitiesQuery.error,
            'Failed to load project responsibilities.',
          )}
          onRetry={() => void responsibilitiesQuery.refetch()}
        />
      ) : !responsibilitiesQuery.data || responsibilitiesQuery.data.items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No responsibilities scoped to this project yet.</Text>
        </View>
      ) : (
        responsibilitiesQuery.data.items.map((r) => (
          <Pressable
            key={r.id}
            style={styles.card}
            onPress={() => onSelectResponsibility(r.id)}
          >
            <Text style={styles.cardTitle}>{r.name}</Text>
            <Text style={styles.meta}>
              {r.category} · {r.activeAssigneeCount} assigned ·{' '}
              {r.inCharge ? `In-Charge: ${r.inCharge.displayName}` : 'No In-Charge'}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  card: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
  emptyBox: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#64748b' },
});
