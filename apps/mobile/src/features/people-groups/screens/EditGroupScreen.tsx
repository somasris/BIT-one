import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileGroupDetailQuery, useMobileUpdateGroupMutation } from '../hooks';

export interface EditGroupScreenProps {
  workspaceId: string;
  groupId: string;
  onBack: () => void;
}

export function EditGroupScreen({ workspaceId, groupId, onBack }: EditGroupScreenProps) {
  const groupQuery = useMobileGroupDetailQuery(workspaceId, groupId);
  const updateMutation = useMobileUpdateGroupMutation(workspaceId, groupId);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  useEffect(() => {
    if (groupQuery.data) {
      setName(groupQuery.data.name);
      setSlug(groupQuery.data.slug);
      setDescription(groupQuery.data.description ?? '');
      setVisibility(groupQuery.data.visibility as 'public' | 'private');
    }
  }, [groupQuery.data]);

  if (groupQuery.isLoading) {
    return <LoadingState label="Loading group..." />;
  }

  if (groupQuery.isError || !groupQuery.data) {
    return (
      <ErrorState
        title="Unable to load group"
        message={groupQuery.isError ? getMobileErrorMessage(groupQuery.error) : 'Not found.'}
        onRetry={onBack}
      />
    );
  }

  const handleSave = async () => {
    await updateMutation.mutateAsync({
      name: name.trim(),
      slug: slug.trim(),
      description: description.trim() || null,
      visibility,
    });
    onBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Edit Group</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        {updateMutation.isError ? (
          <Text style={authStyles.fieldError}>{getMobileErrorMessage(updateMutation.error)}</Text>
        ) : null}

        <TextInput
          style={authStyles.input}
          placeholder="Group name"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={authStyles.input}
          placeholder="Slug"
          value={slug}
          onChangeText={setSlug}
          autoCapitalize="none"
        />
        <TextInput
          style={authStyles.input}
          placeholder="Description"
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
          disabled={updateMutation.isPending}
          onPress={() => void handleSave()}
        >
          <Text style={authStyles.primaryButtonText}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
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
