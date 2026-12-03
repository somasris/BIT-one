import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileCreateGroupMutation } from '../hooks';

export interface CreateGroupScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreated: (groupId: string) => void;
}

export function CreateGroupScreen({ workspaceId, onBack, onCreated }: CreateGroupScreenProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const createMutation = useMobileCreateGroupMutation(workspaceId);

  const handleSubmit = async () => {
    const created = await createMutation.mutateAsync({
      name: name.trim(),
      description: description.trim() || null,
      visibility,
    });
    onCreated(created.id);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Create Group</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        {createMutation.isError ? (
          <Text style={authStyles.fieldError}>{getMobileErrorMessage(createMutation.error)}</Text>
        ) : null}

        <TextInput
          style={authStyles.input}
          placeholder="Group name"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={authStyles.input}
          placeholder="Description (optional)"
          value={description}
          onChangeText={setDescription}
          multiline
        />

        <View style={styles.visibilityRow}>
          <Pressable
            style={visibility === 'public' ? authStyles.primaryButton : authStyles.secondaryButton}
            onPress={() => setVisibility('public')}
          >
            <Text
              style={
                visibility === 'public'
                  ? authStyles.primaryButtonText
                  : authStyles.secondaryButtonText
              }
            >
              Public
            </Text>
          </Pressable>
          <Pressable
            style={visibility === 'private' ? authStyles.primaryButton : authStyles.secondaryButton}
            onPress={() => setVisibility('private')}
          >
            <Text
              style={
                visibility === 'private'
                  ? authStyles.primaryButtonText
                  : authStyles.secondaryButtonText
              }
            >
              Private
            </Text>
          </Pressable>
        </View>

        <Pressable
          style={[authStyles.primaryButton, { marginTop: 12 }]}
          disabled={createMutation.isPending || name.trim().length < 2}
          onPress={() => void handleSubmit()}
        >
          <Text style={authStyles.primaryButtonText}>
            {createMutation.isPending ? 'Creating...' : 'Create Group'}
          </Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  visibilityRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
});
