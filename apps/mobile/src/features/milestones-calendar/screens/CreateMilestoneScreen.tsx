import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileCreateMilestoneMutation } from '../hooks';

export interface CreateMilestoneScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
  onCreated: (milestoneId: string) => void;
}

export function CreateMilestoneScreen({
  workspaceId,
  projectId,
  onBack,
  onCreated,
}: CreateMilestoneScreenProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMobileCreateMilestoneMutation(workspaceId, projectId);

  const handleSubmit = async () => {
    setError(null);
    try {
      const created = await createMutation.mutateAsync({
        title: title.trim(),
        description: description.trim() || null,
        status: 'planned',
        startDate: startDate.trim() || null,
        targetDate: targetDate.trim() || null,
      });
      onCreated(created.id);
    } catch (err) {
      setError(getMobileErrorMessage(err, 'Failed to create milestone.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>New Milestone</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Cancel</Text>
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TextInput
        style={authStyles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Milestone title"
      />
      <TextInput
        style={authStyles.input}
        value={description}
        onChangeText={setDescription}
        placeholder="Description (optional)"
        multiline
      />
      <TextInput
        style={authStyles.input}
        value={startDate}
        onChangeText={setStartDate}
        placeholder="Start date (YYYY-MM-DD, optional)"
      />
      <TextInput
        style={authStyles.input}
        value={targetDate}
        onChangeText={setTargetDate}
        placeholder="Target date (YYYY-MM-DD, optional)"
      />

      <Pressable style={authStyles.primaryButton} onPress={() => void handleSubmit()}>
        <Text style={authStyles.primaryButtonText}>Create Milestone</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  error: { color: '#dc2626', fontSize: 13 },
});
