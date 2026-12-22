import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileHasPermission } from '../../rbac/hooks';
import { useMobileMemberTasksQuery } from '../../tasks/hooks';
import { useMobilePersonProfileQuery, useMobileUpdatePersonProfileMutation } from '../hooks';

export interface MemberProfileScreenProps {
  workspaceId: string;
  membershipId: string;
  onBack: () => void;
  onSelectGroup: (groupId: string) => void;
}

export function MemberProfileScreen({
  workspaceId,
  membershipId,
  onBack,
  onSelectGroup,
}: MemberProfileScreenProps) {
  const currentUser = useMobileAuthStore((s) => s.user);
  const [isEditing, setIsEditing] = useState(false);
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('');
  const [bio, setBio] = useState('');

  const profileQuery = useMobilePersonProfileQuery(workspaceId, membershipId);
  const memberTasksQuery = useMobileMemberTasksQuery(workspaceId, membershipId);
  const updateMutation = useMobileUpdatePersonProfileMutation(workspaceId, membershipId);

  const canUpdateAny = useMobileHasPermission('user:update', 'workspace', workspaceId);
  const canManageMembers = useMobileHasPermission(
    'workspace:manage_members',
    'workspace',
    workspaceId,
  );

  useEffect(() => {
    if (profileQuery.data) {
      setJobTitle(profileQuery.data.jobTitle ?? '');
      setDepartment(profileQuery.data.department ?? '');
      setLocation(profileQuery.data.location ?? '');
      setBio(profileQuery.data.bio ?? '');
    }
  }, [profileQuery.data]);

  if (profileQuery.isLoading) {
    return <LoadingState label="Loading member profile..." />;
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Unable to load profile"
        message={
          profileQuery.isError
            ? getMobileErrorMessage(profileQuery.error)
            : 'Member not found or access denied.'
        }
        onRetry={onBack}
      />
    );
  }

  const profile = profileQuery.data;
  const canEdit = profile.userId === currentUser?.id || canUpdateAny || canManageMembers;

  const handleSave = async () => {
    await updateMutation.mutateAsync({
      jobTitle: jobTitle.trim() || null,
      department: department.trim() || null,
      location: location.trim() || null,
      bio: bio.trim() || null,
    });
    setIsEditing(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{profile.displayName}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {isEditing ? (
        <View style={authStyles.card}>
          <Text style={styles.sectionTitle}>Edit Workspace Profile</Text>
          {updateMutation.isError ? (
            <Text style={authStyles.fieldError}>{getMobileErrorMessage(updateMutation.error)}</Text>
          ) : null}

          <TextInput
            style={authStyles.input}
            placeholder="Job Title"
            value={jobTitle}
            onChangeText={setJobTitle}
          />
          <TextInput
            style={authStyles.input}
            placeholder="Department"
            value={department}
            onChangeText={setDepartment}
          />
          <TextInput
            style={authStyles.input}
            placeholder="Location"
            value={location}
            onChangeText={setLocation}
          />
          <TextInput
            style={authStyles.input}
            placeholder="Bio"
            value={bio}
            onChangeText={setBio}
            multiline
          />

          <View style={styles.actions}>
            <Pressable
              style={authStyles.primaryButton}
              disabled={updateMutation.isPending}
              onPress={() => void handleSave()}
            >
              <Text style={authStyles.primaryButtonText}>Save</Text>
            </Pressable>
            <Pressable style={authStyles.secondaryButton} onPress={() => setIsEditing(false)}>
              <Text style={authStyles.secondaryButtonText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={authStyles.card}>
          <Text style={styles.meta}>{profile.email}</Text>
          <Text style={styles.row}>Status: {profile.status}</Text>
          <Text style={styles.row}>Job Title: {profile.jobTitle ?? 'Not specified'}</Text>
          <Text style={styles.row}>Department: {profile.department ?? 'Not specified'}</Text>
          <Text style={styles.row}>Location: {profile.location ?? 'Not specified'}</Text>
          <Text style={styles.row}>
            Roles: {profile.roles.map((r) => r.roleName).join(', ') || 'None'}
          </Text>
          {profile.bio ? <Text style={styles.row}>Bio: {profile.bio}</Text> : null}

          {canEdit ? (
            <Pressable
              style={[authStyles.primaryButton, { marginTop: 12 }]}
              onPress={() => setIsEditing(true)}
            >
              <Text style={authStyles.primaryButtonText}>Edit Profile</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>Groups ({profile.groups.length})</Text>
        {profile.groups.length === 0 ? (
          <Text style={styles.meta}>No visible group memberships.</Text>
        ) : (
          profile.groups.map((g) => (
            <Pressable key={g.id} style={styles.groupRow} onPress={() => onSelectGroup(g.id)}>
              <Text style={styles.groupName}>{g.name}</Text>
              <Text style={styles.meta}>
                {g.groupRole} · {g.visibility}
              </Text>
            </Pressable>
          ))
        )}
      </View>

      <View style={authStyles.card}>
        <Text style={styles.sectionTitle}>
          Assigned Tasks ({memberTasksQuery.data?.items.length ?? 0})
        </Text>
        {!memberTasksQuery.data || memberTasksQuery.data.items.length === 0 ? (
          <Text style={styles.meta}>No active tasks assigned.</Text>
        ) : (
          memberTasksQuery.data.items.map((t) => (
            <View key={t.id} style={styles.groupRow}>
              <Text style={styles.groupName}>{t.title}</Text>
              <Text style={styles.meta}>
                {t.project.name} · {t.status.replace('_', ' ')}
              </Text>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a', marginBottom: 8 },
  row: { fontSize: 13, color: '#334155', marginTop: 4 },
  meta: { fontSize: 12, color: '#64748b' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  groupRow: { paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f1f5f9' },
  groupName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
});
