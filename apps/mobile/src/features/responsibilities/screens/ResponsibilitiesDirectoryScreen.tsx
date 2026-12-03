import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileResponsibilitiesQuery } from '../hooks';

export interface ResponsibilitiesDirectoryScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreateResponsibility: () => void;
  onSelectResponsibility: (responsibilityId: string) => void;
}

export function ResponsibilitiesDirectoryScreen({
  workspaceId,
  onBack,
  onCreateResponsibility,
  onSelectResponsibility,
}: ResponsibilitiesDirectoryScreenProps) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'archived'>('active');

  const query = useMobileResponsibilitiesQuery(workspaceId, {
    q: q.trim() || undefined,
    status,
    page: 1,
    limit: 50,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Responsibilities</Text>
        <View style={styles.headerActions}>
          <MobileCan
            permission="responsibility:assign"
            scopeType="workspace"
            scopeId={workspaceId}
          >
            <Pressable style={authStyles.primaryButton} onPress={onCreateResponsibility}>
              <Text style={authStyles.primaryButtonText}>Create</Text>
            </Pressable>
          </MobileCan>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Back</Text>
          </Pressable>
        </View>
      </View>

      <TextInput
        style={styles.input}
        value={q}
        onChangeText={setQ}
        placeholder="Search responsibilities..."
      />

      <View style={styles.chipRow}>
        {(['active', 'inactive', 'archived'] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.chip, status === s && styles.chipActive]}
            onPress={() => setStatus(s)}
          >
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s}</Text>
          </Pressable>
        ))}
      </View>

      {query.isLoading && <LoadingState label="Loading responsibilities..." />}

      {query.isError && (
        <ErrorState
          title="Could not load responsibilities"
          message={getMobileErrorMessage(query.error)}
          onRetry={() => void query.refetch()}
        />
      )}

      {query.data && query.data.items.length === 0 && (
        <Text style={styles.emptyText}>No responsibilities found.</Text>
      )}

      {query.data &&
        query.data.items.map((item) => (
          <Pressable
            key={item.id}
            style={styles.card}
            onPress={() => onSelectResponsibility(item.id)}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <Text style={styles.badge}>{item.category}</Text>
            </View>
            {item.description ? <Text style={styles.cardSub}>{item.description}</Text> : null}
            <View style={styles.cardFooter}>
              <Text style={styles.inChargeText}>
                {item.inCharge
                  ? `In-Charge: ${item.inCharge.displayName}`
                  : 'No In-Charge assigned'}
              </Text>
              <Text style={styles.countText}>{item.activeAssigneeCount} active</Text>
            </View>
          </Pressable>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
  },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
  },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 12, color: '#334155', textTransform: 'capitalize' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  emptyText: { textAlign: 'center', color: '#64748b', marginTop: 16 },
  card: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#ffffff',
    gap: 6,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', flex: 1 },
  badge: {
    fontSize: 11,
    color: '#334155',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  cardSub: { fontSize: 13, color: '#475569' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  inChargeText: { fontSize: 12, fontWeight: '600', color: '#92400e' },
  countText: { fontSize: 12, color: '#64748b' },
});
