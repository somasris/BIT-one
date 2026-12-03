import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { createWorkspaceSchema } from '@bitone/shared';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileCreateWorkspaceMutation } from '../hooks';

export interface CreateWorkspaceScreenProps {
  onBack: () => void;
  onCreated: (workspaceId: string) => void;
}

export function CreateWorkspaceScreen({ onBack, onCreated }: CreateWorkspaceScreenProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const createMutation = useMobileCreateWorkspaceMutation();

  const handleSubmit = async () => {
    const parsed = createWorkspaceSchema.safeParse({
      name,
      ...(slug.trim() ? { slug } : {}),
      ...(description.trim() ? { description } : {}),
    });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid workspace details');
      return;
    }
    setValidationError(null);
    const { workspace } = await createMutation.mutateAsync(parsed.data);
    onCreated(workspace.id);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={authStyles.card}>
        <Text style={styles.title}>Create Workspace</Text>
        <Text style={styles.label}>Workspace Name</Text>
        <TextInput
          style={authStyles.input}
          value={name}
          onChangeText={setName}
          placeholder="e.g. Engineering Ops"
        />
        <Text style={styles.label}>Slug (optional)</Text>
        <TextInput
          style={authStyles.input}
          value={slug}
          onChangeText={setSlug}
          autoCapitalize="none"
          placeholder="engineering-ops"
        />
        <Text style={styles.label}>Description (optional)</Text>
        <TextInput
          style={authStyles.input}
          value={description}
          onChangeText={setDescription}
          placeholder="Team coordination space"
        />

        {validationError ? <Text style={authStyles.fieldError}>{validationError}</Text> : null}
        {createMutation.isError ? (
          <Text style={authStyles.fieldError}>{getMobileErrorMessage(createMutation.error)}</Text>
        ) : null}

        <View style={styles.buttons}>
          <Pressable
            style={authStyles.primaryButton}
            disabled={createMutation.isPending}
            onPress={() => void handleSubmit()}
          >
            <Text style={authStyles.primaryButtonText}>
              {createMutation.isPending ? 'Creating...' : 'Create Workspace'}
            </Text>
          </Pressable>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, backgroundColor: '#f8fafc', flexGrow: 1, justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 10, marginBottom: 4 },
  buttons: { marginTop: 16, gap: 8 },
});
