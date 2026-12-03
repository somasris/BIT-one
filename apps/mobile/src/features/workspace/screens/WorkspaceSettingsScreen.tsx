import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import {
  useMobileActivateWorkspaceMutation,
  useMobileDeactivateWorkspaceMutation,
  useMobileUpdateWorkspaceMutation,
  useMobileUpdateWorkspaceSettingsMutation,
  useMobileWorkspaceDetailQuery,
} from '../hooks';

export interface WorkspaceSettingsScreenProps {
  workspaceId: string;
  onBack: () => void;
}

export function WorkspaceSettingsScreen({ workspaceId, onBack }: WorkspaceSettingsScreenProps) {
  const detailQuery = useMobileWorkspaceDetailQuery(workspaceId);
  const updateWsMutation = useMobileUpdateWorkspaceMutation(workspaceId);
  const updateSettingsMutation = useMobileUpdateWorkspaceSettingsMutation(workspaceId);
  const deactivateMutation = useMobileDeactivateWorkspaceMutation(workspaceId);
  const activateMutation = useMobileActivateWorkspaceMutation(workspaceId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [timezone, setTimezone] = useState('UTC');
  const [allowMemberInvites, setAllowMemberInvites] = useState(false);

  useEffect(() => {
    if (detailQuery.data) {
      setName(detailQuery.data.name);
      setDescription(detailQuery.data.description ?? '');
      setTimezone(detailQuery.data.settings?.timezone ?? 'UTC');
      setAllowMemberInvites(detailQuery.data.settings?.allowMemberInvites ?? false);
    }
  }, [detailQuery.data]);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading workspace settings..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Unable to load settings"
        message={
          detailQuery.isError ? getMobileErrorMessage(detailQuery.error) : 'Workspace unavailable.'
        }
        onRetry={onBack}
      />
    );
  }

  const ws = detailQuery.data;

  const handleSave = async () => {
    await updateWsMutation.mutateAsync({ name, description: description || null });
    await updateSettingsMutation.mutateAsync({ timezone, allowMemberInvites });
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={authStyles.card}>
        <Text style={styles.title}>Workspace Settings</Text>
        <Text style={styles.label}>Name</Text>
        <TextInput style={authStyles.input} value={name} onChangeText={setName} />
        <Text style={styles.label}>Description</Text>
        <TextInput style={authStyles.input} value={description} onChangeText={setDescription} />
        <Text style={styles.label}>Timezone</Text>
        <TextInput style={authStyles.input} value={timezone} onChangeText={setTimezone} />

        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Allow member invites</Text>
          <Switch value={allowMemberInvites} onValueChange={setAllowMemberInvites} />
        </View>

        {(updateWsMutation.isError || updateSettingsMutation.isError) ? (
          <Text style={authStyles.fieldError}>
            {getMobileErrorMessage(updateWsMutation.error ?? updateSettingsMutation.error)}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            style={authStyles.primaryButton}
            disabled={updateWsMutation.isPending || updateSettingsMutation.isPending}
            onPress={() => void handleSave()}
          >
            <Text style={authStyles.primaryButtonText}>Save Changes</Text>
          </Pressable>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Back</Text>
          </Pressable>
        </View>
      </View>

      <MobileCan permission="workspace:delete" scopeType="workspace" scopeId={workspaceId}>
        <View style={authStyles.card}>
          <Text style={styles.title}>Lifecycle</Text>
          {ws.status === 'active' ? (
            <Pressable
              style={[authStyles.secondaryButton, { marginTop: 8 }]}
              onPress={() => void deactivateMutation.mutateAsync()}
            >
              <Text style={authStyles.secondaryButtonText}>Deactivate Workspace</Text>
            </Pressable>
          ) : (
            <Pressable
              style={[authStyles.primaryButton, { marginTop: 8 }]}
              onPress={() => void activateMutation.mutateAsync()}
            >
              <Text style={authStyles.primaryButtonText}>Reactivate Workspace</Text>
            </Pressable>
          )}
        </View>
      </MobileCan>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  title: { fontSize: 18, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 10, marginBottom: 4 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  switchLabel: { fontSize: 13, color: '#334155', fontWeight: '500' },
  actions: { marginTop: 16, gap: 8 },
});
