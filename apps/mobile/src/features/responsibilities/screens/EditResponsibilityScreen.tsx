import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileResponsibilityDetailQuery,
  useMobileUpdateResponsibilityMutation,
} from '../hooks';

export interface EditResponsibilityScreenProps {
  workspaceId: string;
  responsibilityId: string;
  onBack: () => void;
}

export function EditResponsibilityScreen({
  workspaceId,
  responsibilityId,
  onBack,
}: EditResponsibilityScreenProps) {
  const detailQuery = useMobileResponsibilityDetailQuery(workspaceId, responsibilityId);
  const updateMutation = useMobileUpdateResponsibilityMutation(workspaceId, responsibilityId);

  const [name, setName] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [description, setDescription] = useState('');

  useEffect(() => {
    const resp = detailQuery.data;
    if (resp) {
      setName(resp.name);
      setStatus(resp.status === 'inactive' ? 'inactive' : 'active');
      setDescription(resp.description ?? '');
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading responsibility..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Could not load responsibility"
        message={getMobileErrorMessage(detailQuery.error)}
      />
    );
  }

  const handleSave = async () => {
    await updateMutation.mutateAsync({
      name: name.trim(),
      status,
      description: description.trim() || null,
    });
    onBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Edit Responsibility</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Cancel</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Name</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} />

      <Text style={styles.label}>Status</Text>
      <View style={styles.chipRow}>
        {(['active', 'inactive'] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.chip, status === s && styles.chipActive]}
            onPress={() => setStatus(s)}
          >
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>{s}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        multiline
        value={description}
        onChangeText={setDescription}
      />

      {updateMutation.isError && (
        <Text style={styles.errorText}>{getMobileErrorMessage(updateMutation.error)}</Text>
      )}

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
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
  },
  textArea: { minHeight: 80, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#ffffff',
  },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 12, color: '#334155', textTransform: 'capitalize' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  errorText: { fontSize: 12, color: '#b91c1c' },
});
