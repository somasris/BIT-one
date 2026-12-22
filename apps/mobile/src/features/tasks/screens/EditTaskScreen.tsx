import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TASK_PRIORITIES } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileTaskDetailQuery, useMobileUpdateTaskMutation } from '../hooks';

export interface EditTaskScreenProps {
  workspaceId: string;
  taskId: string;
  onBack: () => void;
}

export function EditTaskScreen({ workspaceId, taskId, onBack }: EditTaskScreenProps) {
  const taskQuery = useMobileTaskDetailQuery(workspaceId, taskId);
  const updateMutation = useMobileUpdateTaskMutation(workspaceId, taskId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<(typeof TASK_PRIORITIES)[number]>('medium');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const task = taskQuery.data?.task;

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setDescription(task.description ?? '');
      setPriority(task.priority as (typeof TASK_PRIORITIES)[number]);
      setStartDate(task.startDate ?? '');
      setDueDate(task.dueDate ?? '');
    }
  }, [task]);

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

  const handleSave = async () => {
    setError(null);
    try {
      await updateMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        priority,
        startDate: startDate.trim() || null,
        dueDate: dueDate.trim() || null,
      });
      onBack();
    } catch (err) {
      setError(getMobileErrorMessage(err, 'Failed to update task.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Edit Task</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Cancel</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <TextInput style={authStyles.input} value={title} onChangeText={setTitle} placeholder="Title" />
      <TextInput
        style={[authStyles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        value={description}
        onChangeText={setDescription}
        placeholder="Description"
        multiline
      />

      <Text style={styles.label}>Priority</Text>
      <View style={styles.chipRow}>
        {TASK_PRIORITIES.map((p) => (
          <Pressable
            key={p}
            style={[styles.chip, priority === p && styles.chipActive]}
            onPress={() => setPriority(p)}
          >
            <Text style={[styles.chipText, priority === p && styles.chipTextActive]}>{p}</Text>
          </Pressable>
        ))}
      </View>

      <TextInput
        style={authStyles.input}
        value={startDate}
        onChangeText={setStartDate}
        placeholder="Start date (YYYY-MM-DD)"
      />
      <TextInput
        style={authStyles.input}
        value={dueDate}
        onChangeText={setDueDate}
        placeholder="Due date (YYYY-MM-DD)"
      />

      <Pressable
        style={authStyles.primaryButton}
        disabled={updateMutation.isPending}
        onPress={() => void handleSave()}
      >
        <Text style={authStyles.primaryButtonText}>
          {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, flexGrow: 1, backgroundColor: '#f8fafc' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155' },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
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
  errorText: { fontSize: 12, color: '#dc2626' },
});
