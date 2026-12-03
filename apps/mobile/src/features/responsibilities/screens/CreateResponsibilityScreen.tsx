import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileGroupsDirectoryQuery } from '../../people-groups/hooks';
import { useMobileCreateResponsibilityMutation } from '../hooks';

export interface CreateResponsibilityScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreated: (responsibilityId: string) => void;
}

export function CreateResponsibilityScreen({
  workspaceId,
  onBack,
  onCreated,
}: CreateResponsibilityScreenProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<
    'functional' | 'operational' | 'coordination' | 'governance' | 'other'
  >('operational');
  const [scopeType, setScopeType] = useState<'workspace' | 'group'>('workspace');
  const [scopeId, setScopeId] = useState('');
  const [allowMultipleAssignees, setAllowMultipleAssignees] = useState(true);
  const [description, setDescription] = useState('');

  const groupsQuery = useMobileGroupsDirectoryQuery(workspaceId, { status: 'active', limit: 50 });
  const createMutation = useMobileCreateResponsibilityMutation(workspaceId);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    const created = await createMutation.mutateAsync({
      name: name.trim(),
      category,
      scopeType,
      scopeId: scopeType === 'group' ? scopeId : null,
      allowMultipleAssignees,
      description: description.trim() || null,
    });
    onCreated(created.id);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Create Responsibility</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Cancel</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g., Frontend Development"
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.chipRow}>
        {(['functional', 'operational', 'coordination', 'governance', 'other'] as const).map(
          (c) => (
            <Pressable
              key={c}
              style={[styles.chip, category === c && styles.chipActive]}
              onPress={() => setCategory(c)}
            >
              <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
            </Pressable>
          ),
        )}
      </View>

      <Text style={styles.label}>Scope</Text>
      <View style={styles.chipRow}>
        {(['workspace', 'group'] as const).map((s) => (
          <Pressable
            key={s}
            style={[styles.chip, scopeType === s && styles.chipActive]}
            onPress={() => setScopeType(s)}
          >
            <Text style={[styles.chipText, scopeType === s && styles.chipTextActive]}>{s}</Text>
          </Pressable>
        ))}
      </View>

      {scopeType === 'group' && (
        <View style={styles.groupList}>
          <Text style={styles.label}>Select Target Group</Text>
          {(groupsQuery.data?.items ?? []).map((g) => (
            <Pressable
              key={g.id}
              style={[styles.chip, scopeId === g.id && styles.chipActive]}
              onPress={() => setScopeId(g.id)}
            >
              <Text style={[styles.chipText, scopeId === g.id && styles.chipTextActive]}>
                {g.name}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <Pressable
        style={[styles.chip, allowMultipleAssignees && styles.chipActive]}
        onPress={() => setAllowMultipleAssignees((v) => !v)}
      >
        <Text style={[styles.chipText, allowMultipleAssignees && styles.chipTextActive]}>
          {allowMultipleAssignees ? 'Multiple Assignees: Allowed' : 'Single Assignee Only'}
        </Text>
      </Pressable>

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        multiline
        value={description}
        onChangeText={setDescription}
        placeholder="Optional description..."
      />

      {createMutation.isError && (
        <Text style={styles.errorText}>{getMobileErrorMessage(createMutation.error)}</Text>
      )}

      <Pressable
        style={authStyles.primaryButton}
        disabled={createMutation.isPending}
        onPress={() => void handleSubmit()}
      >
        <Text style={authStyles.primaryButtonText}>
          {createMutation.isPending ? 'Creating...' : 'Create Responsibility'}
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  groupList: { gap: 8 },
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
