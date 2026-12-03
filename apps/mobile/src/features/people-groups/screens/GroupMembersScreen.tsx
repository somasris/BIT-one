import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import {
  useMobileAddGroupMemberMutation,
  useMobileGroupDetailQuery,
  useMobileGroupMembersQuery,
  useMobilePeopleDirectoryQuery,
  useMobileRemoveGroupMemberMutation,
  useMobileUpdateGroupMemberRoleMutation,
} from '../hooks';

export interface GroupMembersScreenProps {
  workspaceId: string;
  groupId: string;
  onBack: () => void;
  onSelectPerson: (membershipId: string) => void;
}

export function GroupMembersScreen({
  workspaceId,
  groupId,
  onBack,
  onSelectPerson,
}: GroupMembersScreenProps) {
  const [q, setQ] = useState('');

  const groupQuery = useMobileGroupDetailQuery(workspaceId, groupId);
  const membersQuery = useMobileGroupMembersQuery(workspaceId, groupId, {
    q: q.trim() || undefined,
    page: 1,
    limit: 50,
  });
  const peopleQuery = useMobilePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 50 });

  const addMutation = useMobileAddGroupMemberMutation(workspaceId, groupId);
  const roleMutation = useMobileUpdateGroupMemberRoleMutation(workspaceId, groupId);
  const removeMutation = useMobileRemoveGroupMemberMutation(workspaceId, groupId);

  const hasManageMembers = useMobileHasPermission('group:manage_members', 'workspace', workspaceId);

  if (groupQuery.isLoading || membersQuery.isLoading) {
    return <LoadingState label="Loading group members..." />;
  }

  if (groupQuery.isError || membersQuery.isError || !groupQuery.data || !membersQuery.data) {
    return (
      <ErrorState
        title="Unable to load group members"
        message={getMobileErrorMessage(groupQuery.error ?? membersQuery.error)}
        onRetry={onBack}
      />
    );
  }

  const group = groupQuery.data;
  const isArchived = group.status === 'archived';
  const canManage = !isArchived && (group.myGroupRole === 'leader' || hasManageMembers);

  const existingIds = new Set(membersQuery.data.items.map((m) => m.membershipId));
  const addablePeople = (peopleQuery.data?.items ?? []).filter(
    (p) => !existingIds.has(p.membershipId),
  );
  const mutationError = addMutation.error ?? roleMutation.error ?? removeMutation.error;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{group.name} Members</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {isArchived ? (
        <Text style={styles.meta}>This group is archived. Memberships are read-only.</Text>
      ) : null}

      {mutationError ? (
        <Text style={authStyles.fieldError}>{getMobileErrorMessage(mutationError)}</Text>
      ) : null}

      <TextInput
        style={authStyles.input}
        placeholder="Filter group members..."
        value={q}
        onChangeText={setQ}
      />

      {canManage && addablePeople.length > 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.sectionTitle}>Add Workspace Member</Text>
          {addablePeople.slice(0, 5).map((person) => (
            <View key={person.membershipId} style={styles.addRow}>
              <Text style={styles.meta}>{person.displayName}</Text>
              <Pressable
                style={authStyles.secondaryButton}
                onPress={() =>
                  void addMutation.mutateAsync({
                    membershipId: person.membershipId,
                    role: 'member',
                  })
                }
              >
                <Text style={authStyles.secondaryButtonText}>Add</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {membersQuery.data.items.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.name}>No members</Text>
          <Text style={styles.meta}>No members match the filter.</Text>
        </View>
      ) : (
        membersQuery.data.items.map((m) => (
          <View key={m.id} style={authStyles.card}>
            <Pressable onPress={() => onSelectPerson(m.membershipId)}>
              <Text style={styles.name}>{m.displayName}</Text>
            </Pressable>
            <Text style={styles.meta}>
              {m.email} · {m.role}
            </Text>
            {canManage ? (
              <View style={styles.actions}>
                <Pressable
                  style={authStyles.secondaryButton}
                  onPress={() =>
                    void roleMutation.mutateAsync({
                      membershipId: m.membershipId,
                      input: { role: m.role === 'leader' ? 'member' : 'leader' },
                    })
                  }
                >
                  <Text style={authStyles.secondaryButtonText}>
                    {m.role === 'leader' ? 'Demote' : 'Make Leader'}
                  </Text>
                </Pressable>
                <Pressable
                  style={authStyles.secondaryButton}
                  onPress={() => void removeMutation.mutateAsync(m.membershipId)}
                >
                  <Text style={authStyles.secondaryButtonText}>Remove</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: '#0f172a', flex: 1 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a', marginBottom: 6 },
  name: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  addRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
});
