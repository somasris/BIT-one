import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileChannelMessagesQuery,
  useMobileChannelRealtime,
  useMobileChannelsQuery,
  useMobileCreateChannelMutation,
  useMobileSendMessageMutation,
} from '../hooks';

export interface CommunicationScreenProps {
  workspaceId: string;
  onBack: () => void;
}

export function CommunicationScreen({ workspaceId, onBack }: CommunicationScreenProps) {
  const [selectedChannelId, setSelectedChannelId] = useState('');
  const [threadParentId, setThreadParentId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [msgText, setMsgText] = useState('');

  const channelsQuery = useMobileChannelsQuery(workspaceId);
  const channels = channelsQuery.data ?? [];
  const activeChannelId = selectedChannelId || channels[0]?.id || '';

  useMobileChannelRealtime(workspaceId, activeChannelId);

  const messagesQuery = useMobileChannelMessagesQuery(workspaceId, activeChannelId, {
    limit: 50,
    ...(threadParentId ? { parentMessageId: threadParentId } : {}),
  });
  const createChannelMutation = useMobileCreateChannelMutation(workspaceId);
  const sendMutation = useMobileSendMessageMutation(workspaceId, activeChannelId);

  const handleCreateChannel = async () => {
    if (!newChannelName.trim()) return;
    const created = await createChannelMutation.mutateAsync({
      name: newChannelName.trim(),
      scopeType: 'workspace',
      visibility: 'public',
    });
    setSelectedChannelId(created.id);
    setNewChannelName('');
    setShowCreate(false);
  };

  const handleSend = async () => {
    if (!activeChannelId || !msgText.trim()) return;
    await sendMutation.mutateAsync({
      body: msgText.trim(),
      ...(threadParentId ? { parentMessageId: threadParentId } : {}),
    });
    setMsgText('');
  };

  if (channelsQuery.isLoading) {
    return <LoadingState label="Loading communication..." />;
  }

  if (channelsQuery.isError) {
    return (
      <ErrorState
        message={getMobileErrorMessage(channelsQuery.error, 'Failed to load channels.')}
        onRetry={() => void channelsQuery.refetch()}
      />
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Communication</Text>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Back</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <Pressable
            style={authStyles.secondaryButton}
            onPress={() => setShowCreate((v) => !v)}
          >
            <Text style={authStyles.secondaryButtonText}>
              {showCreate ? 'Close' : '+ Channel'}
            </Text>
          </Pressable>
          {threadParentId ? (
            <Pressable
              style={authStyles.secondaryButton}
              onPress={() => setThreadParentId(null)}
            >
              <Text style={authStyles.secondaryButtonText}>Exit Thread</Text>
            </Pressable>
          ) : null}
        </View>

        {showCreate ? (
          <View style={styles.card}>
            <TextInput
              style={authStyles.input}
              value={newChannelName}
              onChangeText={setNewChannelName}
              placeholder="New channel name"
            />
            <Pressable style={authStyles.primaryButton} onPress={() => void handleCreateChannel()}>
              <Text style={authStyles.primaryButtonText}>Create Channel</Text>
            </Pressable>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {channels.map((c) => (
            <Pressable
              key={c.id}
              style={
                c.id === activeChannelId ? authStyles.primaryButton : authStyles.secondaryButton
              }
              onPress={() => {
                setSelectedChannelId(c.id);
                setThreadParentId(null);
              }}
            >
              <Text
                style={
                  c.id === activeChannelId
                    ? authStyles.primaryButtonText
                    : authStyles.secondaryButtonText
                }
              >
                #{c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {messagesQuery.isLoading ? (
          <LoadingState label="Loading messages..." />
        ) : (
          <View style={styles.messagesList}>
            {(messagesQuery.data?.items ?? []).map((m) => (
              <View key={m.id} style={styles.card}>
                <Text style={styles.sender}>
                  {m.senderDisplayName} · {m.createdAt.slice(11, 16)}
                  {m.isEdited ? ' (edited)' : ''}
                </Text>
                <Text style={styles.body}>{m.body}</Text>
                {!threadParentId && !m.isDeleted ? (
                  <Pressable onPress={() => setThreadParentId(m.id)}>
                    <Text style={styles.replyLink}>Replies ({m.replyCount})</Text>
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}

        <View style={styles.composer}>
          <TextInput
            style={[authStyles.input, styles.composerInput]}
            value={msgText}
            onChangeText={setMsgText}
            placeholder={threadParentId ? 'Reply in thread...' : 'Write a message...'}
          />
          <Pressable style={authStyles.primaryButton} onPress={() => void handleSend()}>
            <Text style={authStyles.primaryButtonText}>Send</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  messagesList: { gap: 8 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sender: { fontSize: 12, fontWeight: '700', color: '#475569' },
  body: { fontSize: 14, color: '#0f172a' },
  replyLink: { fontSize: 12, color: '#2563eb', fontWeight: '600', marginTop: 2 },
  composer: { gap: 8, marginTop: 8 },
  composerInput: { minHeight: 44 },
});
