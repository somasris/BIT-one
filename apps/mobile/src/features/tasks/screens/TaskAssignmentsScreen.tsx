import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileProjectMembersQuery } from '../../projects/hooks';
import { useMobileHasPermission } from '../../rbac/hooks';
import {
  useMobileAssignTaskMemberMutation,
  useMobileTaskDetailQuery,
  useMobileUnassignTaskMemberMutation,
} from '../hooks';

export interface TaskAssignmentsScreenProps {
  workspaceId: string;
  taskId: string;
  onBack: () => void;
}

export function TaskAssignmentsScreen({ workspaceId, taskId, onBack }: TaskAssignmentsScreenProps) {
  const taskQuery = useMobileTaskDetailQuery(workspaceId, taskId);
  const task = taskQuery.data?.task;
  const projectId = task?.projectId ?? '';

  const membersQuery = useMobileProjectMembersQuery(workspaceId, projectId, {
    status: 'active',
    limit: 100,
  });
  const canTaskAssign = useMobileHasPermission('task:assign', 'project', projectId);

  const assignMutation = useMobileAssignTaskMemberMutation(workspaceId, taskId);
  const unassignMutation = useMobileUnassignTaskMemberMutation(workspaceId, taskId);

  if (taskQuery.isLoading || membersQuery.isLoading) {
    return <LoadingState label="Loading assignees..." />;
  }

  if (taskQuery.isError || !task) {
    return (
      <ErrorState
        message={getMobileErrorMessage(taskQuery.error, 'Task not found.')}
        onRetry={onBack}
      />
    );
  }

  const isReadOnly = task.isArchived || task.project.isArchived;
  const isViewer = task.project.myProjectRole === 'viewer';
  const canAssign =
    !isReadOnly && !isViewer && (task.project.myProjectRole === 'lead' || canTaskAssign);

  const assignedIds = new Set(task.assignees.map((a) => a.membershipId));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Task Assignees</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>Active Assignees ({task.assignees.length})</Text>
        {task.assignees.length === 0 ? (
          <Text style={styles.meta}>No active assignees.</Text>
        ) : (
          task.assignees.map((a) => (
            <View key={a.membershipId} style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{a.displayName}</Text>
                <Text style={styles.meta}>{a.email}</Text>
              </View>
              {canAssign ? (
                <Pressable
                  style={authStyles.secondaryButton}
                  onPress={() => void unassignMutation.mutateAsync(a.membershipId)}
                >
                  <Text style={authStyles.secondaryButtonText}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
          ))
        )}
      </View>

      {canAssign ? (
        <View style={authStyles.card}>
          <Text style={styles.sectionTitle}>Add from Project Members</Text>
          {(membersQuery.data?.items ?? [])
            .filter((m) => !assignedIds.has(m.membershipId))
            .map((m) => (
              <View key={m.membershipId} style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{m.displayName}</Text>
                  <Text style={styles.meta}>{m.role}</Text>
                </View>
                <Pressable
                  style={authStyles.primaryButton}
                  onPress={() => void assignMutation.mutateAsync({ membershipId: m.membershipId })}
                >
                  <Text style={authStyles.primaryButtonText}>Assign</Text>
                </Pressable>
              </View>
            ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f8fafc' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  name: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b' },
});
