import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileProjectDetailQuery } from '../../projects/hooks';
import { useMobileHasPermission } from '../../rbac/hooks';
import { useMobileProjectTasksQuery } from '../hooks';

export interface ProjectTasksScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onCreateTask: () => void;
  onSelectTask: (taskId: string) => void;
}

export function ProjectTasksScreen({
  workspaceId,
  projectId,
  onBack,
  onCreateTask,
  onSelectTask,
}: ProjectTasksScreenProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');

  const projectQuery = useMobileProjectDetailQuery(workspaceId, projectId);
  const tasksQuery = useMobileProjectTasksQuery(workspaceId, projectId, {
    q: search.trim() || undefined,
    status: (statusFilter || undefined) as never,
    limit: 50,
  });
  const canTaskCreate = useHasPermissionSafe(workspaceId, projectId);

  if (projectQuery.isLoading || tasksQuery.isLoading) {
    return <LoadingState label="Loading project tasks..." />;
  }

  if (projectQuery.isError || !projectQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={onBack}
      />
    );
  }

  const project = projectQuery.data.project;
  const isViewer = project.myProjectRole === 'viewer';
  const canCreate =
    !project.isArchived && !isViewer && (project.myProjectRole === 'lead' || canTaskCreate);
  const items = tasksQuery.data?.items ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{project.name} Tasks</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {canCreate ? (
        <Pressable style={authStyles.primaryButton} onPress={onCreateTask}>
          <Text style={authStyles.primaryButtonText}>Create Task</Text>
        </Pressable>
      ) : null}

      <TextInput
        style={authStyles.input}
        placeholder="Search project tasks..."
        value={search}
        onChangeText={setSearch}
      />

      <View style={styles.filterRow}>
        {(['', 'todo', 'in_progress', 'blocked', 'completed'] as const).map((s) => (
          <Pressable
            key={s || 'all'}
            style={[styles.chip, statusFilter === s && styles.chipActive]}
            onPress={() => setStatusFilter(s)}
          >
            <Text style={[styles.chipText, statusFilter === s && styles.chipTextActive]}>
              {s ? s.replace('_', ' ') : 'All'}
            </Text>
          </Pressable>
        ))}
      </View>

      {items.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.meta}>No tasks in this project.</Text>
        </View>
      ) : (
        items.map((t) => (
          <Pressable key={t.id} style={authStyles.card} onPress={() => onSelectTask(t.id)}>
            <Text style={styles.taskTitle}>{t.title}</Text>
            <Text style={styles.meta}>
              {t.status.replace('_', ' ')} · {t.priority}
              {t.isOverdue ? ' · OVERDUE' : ''}
            </Text>
            <Text style={styles.meta}>
              {t.assignees.length > 0
                ? `Assignees: ${t.assignees.map((a) => a.displayName).join(', ')}`
                : 'Unassigned'}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function useHasPermissionSafe(_workspaceId: string, projectId: string) {
  return useMobileHasPermission('task:create', 'project', projectId);
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f8fafc' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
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
