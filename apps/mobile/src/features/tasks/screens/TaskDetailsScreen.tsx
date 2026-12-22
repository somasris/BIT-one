import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TASK_STATUSES } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import {
  useMobileArchiveTaskMutation,
  useMobileCreateTaskCommentMutation,
  useMobileRestoreTaskMutation,
  useMobileTaskCommentsQuery,
  useMobileTaskDetailQuery,
  useMobileTransitionTaskStatusMutation,
} from '../hooks';

export interface TaskDetailsScreenProps {
  workspaceId: string;
  taskId: string;
  onBack: () => void;
  onEdit: () => void;
  onAssignments: () => void;
  onSelectSubtask: (taskId: string) => void;
}

export function TaskDetailsScreen({
  workspaceId,
  taskId,
  onBack,
  onEdit,
  onAssignments,
  onSelectSubtask,
}: TaskDetailsScreenProps) {
  const [commentBody, setCommentBody] = useState('');
  const taskQuery = useMobileTaskDetailQuery(workspaceId, taskId);
  const commentsQuery = useMobileTaskCommentsQuery(workspaceId, taskId);

  const task = taskQuery.data?.task;
  const projectId = task?.projectId ?? '';

  const canTaskUpdate = useMobileHasPermission('task:update', 'project', projectId);
  const canTaskDelete = useMobileHasPermission('task:delete', 'project', projectId);

  const statusMutation = useMobileTransitionTaskStatusMutation(workspaceId, taskId);
  const archiveMutation = useMobileArchiveTaskMutation(workspaceId, taskId);
  const restoreMutation = useMobileRestoreTaskMutation(workspaceId, taskId);
  const commentMutation = useMobileCreateTaskCommentMutation(workspaceId, taskId);

  if (taskQuery.isLoading) {
    return <LoadingState label="Loading task..." />;
  }

  if (taskQuery.isError || !task) {
    return (
      <ErrorState
        message={getMobileErrorMessage(taskQuery.error, 'Task not found.')}
        onRetry={onBack}
      />
    );
  }

  const isViewer = task.project.myProjectRole === 'viewer';
  const isLead = task.project.myProjectRole === 'lead';
  const isMember = task.project.myProjectRole === 'member';
  const isReadOnly = task.isArchived || task.project.isArchived;

  const canEdit = !isReadOnly && !isViewer && (isLead || canTaskUpdate);
  const canArchiveRestore = !task.project.isArchived && !isViewer && (isLead || canTaskDelete);
  const canComment = !isReadOnly && !isViewer && (isLead || isMember || canTaskUpdate);

  const handleComment = async () => {
    if (!commentBody.trim()) return;
    await commentMutation.mutateAsync({ body: commentBody.trim() });
    setCommentBody('');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{task.title}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {isReadOnly ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            {task.project.isArchived ? 'Parent project archived (read-only)' : 'Task archived (read-only)'}
          </Text>
        </View>
      ) : null}

      <View style={authStyles.card}>
        <Text style={styles.meta}>
          {task.project.name} · {task.status.replace('_', ' ')} · {task.priority}
          {task.isOverdue ? ' · OVERDUE' : ''}
        </Text>
        <Text style={styles.body}>{task.description || 'No description provided.'}</Text>
        <Text style={styles.meta}>
          Start: {task.startDate ?? '—'} · Due: {task.dueDate ?? '—'}
        </Text>
        {task.completedAt ? (
          <Text style={styles.meta}>Completed: {task.completedAt.slice(0, 10)}</Text>
        ) : null}
      </View>

      {canEdit ? (
        <View style={authStyles.card}>
          <Text style={styles.sectionTitle}>Status</Text>
          <View style={styles.chipRow}>
            {TASK_STATUSES.map((s) => (
              <Pressable
                key={s}
                style={[styles.chip, task.status === s && styles.chipActive]}
                onPress={() => void statusMutation.mutateAsync({ status: s })}
              >
                <Text style={[styles.chipText, task.status === s && styles.chipTextActive]}>
                  {s.replace('_', ' ')}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable style={authStyles.primaryButton} onPress={onAssignments}>
          <Text style={authStyles.primaryButtonText}>
            Assignees ({task.assignees.length})
          </Text>
        </Pressable>
        {canEdit ? (
          <Pressable style={authStyles.secondaryButton} onPress={onEdit}>
            <Text style={authStyles.secondaryButtonText}>Edit Task</Text>
          </Pressable>
        ) : null}
        {canArchiveRestore ? (
          task.isArchived ? (
            <Pressable
              style={authStyles.secondaryButton}
              onPress={() => void restoreMutation.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Restore Task</Text>
            </Pressable>
          ) : (
            <Pressable
              style={authStyles.secondaryButton}
              onPress={() => void archiveMutation.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Archive Task</Text>
            </Pressable>
          )
        ) : null}
      </View>

      {!task.parentTaskId ? (
        <View style={authStyles.card}>
          <Text style={styles.sectionTitle}>
            Subtasks ({task.completedSubtaskCount}/{task.subtaskCount})
          </Text>
          {task.subtasks.length === 0 ? (
            <Text style={styles.meta}>No subtasks.</Text>
          ) : (
            task.subtasks.map((sub) => (
              <Pressable
                key={sub.id}
                style={styles.subtaskRow}
                onPress={() => onSelectSubtask(sub.id)}
              >
                <Text style={styles.subtaskTitle}>{sub.title}</Text>
                <Text style={styles.meta}>{sub.status.replace('_', ' ')}</Text>
              </Pressable>
            ))
          )}
        </View>
      ) : null}

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>
          Comments ({commentsQuery.data?.items.length ?? task.commentCount})
        </Text>
        {(commentsQuery.data?.items ?? []).map((c) => (
          <View key={c.id} style={styles.commentRow}>
            <Text style={styles.commentAuthor}>{c.authorDisplayName}</Text>
            <Text style={styles.body}>{c.body}</Text>
          </View>
        ))}
        {canComment ? (
          <View style={{ gap: 8, marginTop: 8 }}>
            <TextInput
              style={authStyles.input}
              placeholder="Add a comment..."
              value={commentBody}
              onChangeText={setCommentBody}
            />
            <Pressable
              style={authStyles.primaryButton}
              disabled={!commentBody.trim() || commentMutation.isPending}
              onPress={() => void handleComment()}
            >
              <Text style={authStyles.primaryButtonText}>Post Comment</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f8fafc' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  body: { fontSize: 14, color: '#1e293b', marginTop: 4 },
  meta: { fontSize: 12, color: '#64748b' },
  banner: {
    padding: 10,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#f59e0b',
  },
  bannerText: { fontSize: 12, color: '#92400e', fontWeight: '600' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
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
  actions: { gap: 8 },
  subtaskRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  subtaskTitle: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  commentRow: { paddingVertical: 6, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  commentAuthor: { fontSize: 12, fontWeight: '700', color: '#0f172a' },
});
