import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { TASK_PRIORITIES } from '@bitone/shared';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileCreateTaskMutation } from '../hooks';

export interface CreateTaskScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onCreated: (taskId: string) => void;
}

export function CreateTaskScreen({
  workspaceId,
  projectId,
  onBack,
  onCreated,
}: CreateTaskScreenProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<(typeof TASK_PRIORITIES)[number]>('medium');
  const [dueDate, setDueDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMobileCreateTaskMutation(workspaceId, projectId);

  const handleSubmit = async () => {
    setError(null);
    if (title.trim().length < 2) {
      setError('Task title must be at least 2 characters.');
      return;
    }
    try {
      const res = await createMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        priority,
        dueDate: dueDate.trim() || null,
      });
      onCreated(res.task.id);
    } catch (err) {
      setError(getMobileErrorMessage(err, 'Failed to create task.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Create Task</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Cancel</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <TextInput
        style={authStyles.input}
        placeholder="Task title"
        value={title}
        onChangeText={setTitle}
      />

      <TextInput
        style={[authStyles.input, { minHeight: 80, textAlignVertical: 'top' }]}
        placeholder="Description (optional)"
        multiline
        value={description}
        onChangeText={setDescription}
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
        placeholder="Due date (YYYY-MM-DD, optional)"
        value={dueDate}
        onChangeText={setDueDate}
      />

      <Pressable
        style={authStyles.primaryButton}
        disabled={createMutation.isPending}
        onPress={() => void handleSubmit()}
      >
        <Text style={authStyles.primaryButtonText}>
          {createMutation.isPending ? 'Creating...' : 'Create Task'}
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
