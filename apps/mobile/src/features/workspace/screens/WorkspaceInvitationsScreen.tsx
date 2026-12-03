import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { createWorkspaceInvitationSchema } from '@bitone/shared';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileCreateInvitationMutation,
  useMobileResendInvitationMutation,
  useMobileRevokeInvitationMutation,
  useMobileWorkspaceInvitationsQuery,
} from '../hooks';

export interface WorkspaceInvitationsScreenProps {
  workspaceId: string;
  onBack: () => void;
}

export function WorkspaceInvitationsScreen({
  workspaceId,
  onBack,
}: WorkspaceInvitationsScreenProps) {
  const [email, setEmail] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const invitationsQuery = useMobileWorkspaceInvitationsQuery(workspaceId);
  const createMutation = useMobileCreateInvitationMutation(workspaceId);
  const revokeMutation = useMobileRevokeInvitationMutation(workspaceId);
  const resendMutation = useMobileResendInvitationMutation(workspaceId);

  if (invitationsQuery.isLoading) {
    return <LoadingState label="Loading invitations..." />;
  }

  if (invitationsQuery.isError || !invitationsQuery.data) {
    return (
      <ErrorState
        title="Unable to load invitations"
        message={
          invitationsQuery.isError
            ? getMobileErrorMessage(invitationsQuery.error)
            : 'Access denied.'
        }
        onRetry={onBack}
      />
    );
  }

  const handleInvite = async () => {
    const parsed = createWorkspaceInvitationSchema.safeParse({ email });
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Invalid email');
      return;
    }
    setValidationError(null);
    await createMutation.mutateAsync(parsed.data);
    setEmail('');
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Invitations</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={authStyles.card}>
        <Text style={styles.label}>Invite by Email</Text>
        <TextInput
          style={authStyles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="colleague@example.com"
        />
        {validationError ? <Text style={authStyles.fieldError}>{validationError}</Text> : null}
        {createMutation.isError ? (
          <Text style={authStyles.fieldError}>{getMobileErrorMessage(createMutation.error)}</Text>
        ) : null}
        <Pressable
          style={[authStyles.primaryButton, { marginTop: 10 }]}
          disabled={createMutation.isPending}
          onPress={() => void handleInvite()}
        >
          <Text style={authStyles.primaryButtonText}>
            {createMutation.isPending ? 'Sending...' : 'Send Invitation'}
          </Text>
        </Pressable>
      </View>

      {invitationsQuery.data.map((inv) => (
        <View key={inv.id} style={authStyles.card}>
          <Text style={styles.email}>{inv.email}</Text>
          <Text style={styles.meta}>
            {inv.roleName} · {inv.status}
          </Text>
          {inv.status === 'pending' ? (
            <View style={styles.actions}>
              <Pressable
                style={authStyles.secondaryButton}
                onPress={() => void resendMutation.mutateAsync(inv.id)}
              >
                <Text style={authStyles.secondaryButtonText}>Resend</Text>
              </Pressable>
              <Pressable
                style={authStyles.secondaryButton}
                onPress={() => void revokeMutation.mutateAsync(inv.id)}
              >
                <Text style={authStyles.secondaryButtonText}>Revoke</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginBottom: 4 },
  email: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
