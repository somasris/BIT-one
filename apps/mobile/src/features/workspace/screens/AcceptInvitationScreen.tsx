import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileAcceptInvitationMutation,
  useMobileRejectInvitationMutation,
} from '../hooks';

export interface AcceptInvitationScreenProps {
  onBack: () => void;
  onAccepted: (workspaceId: string) => void;
}

export function AcceptInvitationScreen({ onBack, onAccepted }: AcceptInvitationScreenProps) {
  const [token, setToken] = useState('');
  const acceptMutation = useMobileAcceptInvitationMutation();
  const rejectMutation = useMobileRejectInvitationMutation();

  const handleAccept = async () => {
    const { workspace } = await acceptMutation.mutateAsync(token.trim());
    onAccepted(workspace.id);
  };

  const handleReject = async () => {
    await rejectMutation.mutateAsync(token.trim());
    onBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={authStyles.card}>
        <Text style={styles.title}>Workspace Invitation</Text>
        <Text style={styles.label}>Invitation Token</Text>
        <TextInput
          style={authStyles.input}
          value={token}
          onChangeText={setToken}
          autoCapitalize="none"
          placeholder="Paste invitation token"
        />

        {(acceptMutation.isError || rejectMutation.isError) ? (
          <Text style={authStyles.fieldError}>
            {getMobileErrorMessage(acceptMutation.error ?? rejectMutation.error)}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Pressable
            style={authStyles.primaryButton}
            disabled={!token.trim() || acceptMutation.isPending}
            onPress={() => void handleAccept()}
          >
            <Text style={authStyles.primaryButtonText}>
              {acceptMutation.isPending ? 'Accepting...' : 'Accept Invitation'}
            </Text>
          </Pressable>
          <Pressable
            style={authStyles.secondaryButton}
            disabled={!token.trim() || rejectMutation.isPending}
            onPress={() => void handleReject()}
          >
            <Text style={authStyles.secondaryButtonText}>Reject</Text>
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
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 4 },
  actions: { marginTop: 16, gap: 8 },
});
