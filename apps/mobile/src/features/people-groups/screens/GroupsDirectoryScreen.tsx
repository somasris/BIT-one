import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileGroupsDirectoryQuery } from '../hooks';

export interface GroupsDirectoryScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreateGroup: () => void;
  onSelectGroup: (groupId: string) => void;
}

export function GroupsDirectoryScreen({
  workspaceId,
  onBack,
  onCreateGroup,
  onSelectGroup,
}: GroupsDirectoryScreenProps) {
  const [q, setQ] = useState('');
  const [membership, setMembership] = useState<'all' | 'mine'>('all');
  const [status, setStatus] = useState<'active' | 'archived'>('active');

  const groupsQuery = useMobileGroupsDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    membership,
    status,
    page: 1,
    limit: 50,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Groups</Text>
        <View style={styles.headerActions}>
          <MobileCan permission="group:create" scopeType="workspace" scopeId={workspaceId}>
            <Pressable style={authStyles.primaryButton} onPress={onCreateGroup}>
              <Text style={authStyles.primaryButtonText}>New</Text>
            </Pressable>
          </MobileCan>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Back</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.filterRow}>
        <Pressable
          style={membership === 'all' ? authStyles.primaryButton : authStyles.secondaryButton}
          onPress={() => setMembership('all')}
        >
          <Text
            style={
              membership === 'all' ? authStyles.primaryButtonText : authStyles.secondaryButtonText
            }
          >
            All
          </Text>
        </Pressable>
        <Pressable
          style={membership === 'mine' ? authStyles.primaryButton : authStyles.secondaryButton}
          onPress={() => setMembership('mine')}
        >
          <Text
            style={
              membership === 'mine' ? authStyles.primaryButtonText : authStyles.secondaryButtonText
            }
          >
            My Groups
          </Text>
        </Pressable>
        <Pressable
          style={status === 'archived' ? authStyles.primaryButton : authStyles.secondaryButton}
          onPress={() => setStatus(status === 'active' ? 'archived' : 'active')}
        >
          <Text
            style={
              status === 'archived'
                ? authStyles.primaryButtonText
                : authStyles.secondaryButtonText
            }
          >
            {status === 'archived' ? 'Archived' : 'Active'}
          </Text>
        </Pressable>
      </View>

      <TextInput
        style={authStyles.input}
        placeholder="Search groups..."
        value={q}
        onChangeText={setQ}
      />

      {groupsQuery.isLoading ? (
        <LoadingState label="Loading groups..." />
      ) : groupsQuery.isError || !groupsQuery.data ? (
        <ErrorState
          title="Unable to load groups"
          message={
            groupsQuery.isError ? getMobileErrorMessage(groupsQuery.error) : 'Access denied.'
          }
          onRetry={() => void groupsQuery.refetch()}
        />
      ) : groupsQuery.data.items.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.name}>No groups found</Text>
          <Text style={styles.meta}>No matching groups are visible to you.</Text>
        </View>
      ) : (
        groupsQuery.data.items.map((group) => (
          <Pressable
            key={group.id}
            style={authStyles.card}
            onPress={() => onSelectGroup(group.id)}
          >
            <Text style={styles.name}>{group.name}</Text>
            <Text style={styles.meta}>
              /{group.slug} · {group.visibility} · {group.status}
            </Text>
            {group.description ? <Text style={styles.desc}>{group.description}</Text> : null}
            <Text style={styles.meta}>
              {group.memberCount} members · {group.leaderCount} leaders
              {group.myGroupRole ? ` · Your role: ${group.myGroupRole}` : ''}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', gap: 8 },
  filterRow: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  name: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  desc: { fontSize: 13, color: '#334155', marginTop: 4 },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
});
