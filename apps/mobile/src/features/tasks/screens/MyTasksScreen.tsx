import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileMyTasksQuery } from '../hooks';

export interface MyTasksScreenProps {
  workspaceId: string;
  onBack: () => void;
  onSelectTask: (taskId: string) => void;
}

export function MyTasksScreen({ workspaceId, onBack, onSelectTask }: MyTasksScreenProps) {
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<'assigned' | 'created' | 'all'>('assigned');
  const [onlyOverdue, setOnlyOverdue] = useState(false);

  const tasksQuery = useMobileMyTasksQuery(workspaceId, {
    q: search.trim() || undefined,
    scope,
    overdue: onlyOverdue || undefined,
    limit: 50,
  });

  if (tasksQuery.isLoading) {
    return <LoadingState label="Loading your tasks..." />;
  }

  if (tasksQuery.isError) {
    return (
      <ErrorState
        message={getMobileErrorMessage(tasksQuery.error, 'Failed to load tasks.')}
        onRetry={() => void tasksQuery.refetch()}
      />
    );
  }

  const items = tasksQuery.data?.items ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Tasks</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <TextInput
        style={authStyles.input}
        placeholder="Search tasks..."
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.filterRow}>
        {(['assigned', 'created', 'all'] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.chip, scope === s && styles.chipActive]}
            onPress={() => setScope(s)}
          >
            <Text style={[styles.chipText, scope === s && styles.chipTextActive]}>
              {s === 'assigned' ? 'Assigned' : s === 'created' ? 'Created' : 'All'}
            </Text>
          </Pressable>
        ))}
        <Pressable
          style={[styles.chip, onlyOverdue && styles.chipActive]}
          onPress={() => setOnlyOverdue((v) => !v)}
        >
          <Text style={[styles.chipText, onlyOverdue && styles.chipTextActive]}>Overdue</Text>
        </Pressable>
      </View>

      {items.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.meta}>No matching tasks found.</Text>
        </View>
      ) : (
        items.map((t) => (
          <Pressable key={t.id} style={authStyles.card} onPress={() => onSelectTask(t.id)}>
            <Text style={styles.taskTitle}>{t.title}</Text>
            <Text style={styles.meta}>
              {t.project.name} · {t.status.replace('_', ' ')} · {t.priority}
              {t.isOverdue ? ' · OVERDUE' : ''}
            </Text>
            {t.dueDate ? <Text style={styles.meta}>Due: {t.dueDate}</Text> : null}
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f8fafc' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  chipActive: { backgroundColor: '#2563eb', borderColor: '#2563eb' },
  chipText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  chipTextActive: { color: '#ffffff' },
  taskTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
});
