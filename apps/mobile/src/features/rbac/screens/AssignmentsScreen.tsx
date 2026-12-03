import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LoadingState } from '../../../components/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { useMobileAuthStore } from '../../../stores/auth.store';
import { MobileForbiddenState } from '../components/Can';
import {
  useMobileAssignUserRoleMutation,
  useMobileEffectivePermissionsQuery,
  useMobileHasPermission,
  useMobileRevokeUserRoleMutation,
  useMobileRolesQuery,
  useMobileUserRolesQuery,
} from '../hooks';

export interface AssignmentsScreenProps {
  onBack: () => void;
}

export function AssignmentsScreen({ onBack }: AssignmentsScreenProps) {
  const currentUser = useMobileAuthStore((s) => s.user);
  const [targetUserId, setTargetUserId] = useState(() => currentUser?.id ?? '');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const canAssign = useMobileHasPermission('role:assign');
  const canReadRoles = useMobileHasPermission('role:read');

  const rolesQuery = useMobileRolesQuery(undefined, canReadRoles);
  const userRolesQuery = useMobileUserRolesQuery(
    targetUserId,
    canReadRoles && Boolean(targetUserId),
  );
  const assignMutation = useMobileAssignUserRoleMutation(targetUserId);
  const revokeMutation = useMobileRevokeUserRoleMutation(targetUserId);

  if (effectiveQuery.isLoading) {
    return <LoadingState label="Checking permissions..." />;
  }

  if (!canAssign) {
    return (
      <MobileForbiddenState
        title="Role Assignments Restricted"
        description="You need the role:assign permission to manage user role assignments."
        onBack={onBack}
      />
    );
  }

  const handleAssign = async () => {
    if (!selectedRoleId || !targetUserId) return;
    setErrorMsg(null);
    const role = (rolesQuery.data ?? []).find((r) => r.id === selectedRoleId);
    try {
      await assignMutation.mutateAsync({
        roleId: selectedRoleId,
        scopeType: role?.scopeType ?? 'platform',
        scopeId: null,
        expiresAt: null,
      });
      setSelectedRoleId('');
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : 'Failed to assign role');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Pressable onPress={onBack}>
          <Text style={styles.backLink}>&larr; Back to Home</Text>
        </Pressable>
        <Text style={styles.title}>User Role Assignments</Text>
        <Text style={styles.meta}>Target User UUID</Text>
        <TextInput
          style={styles.input}
          value={targetUserId}
          onChangeText={setTargetUserId}
          autoCapitalize="none"
          placeholder="Enter User UUID"
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Assign Role</Text>
        {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}
        <View style={styles.rolePickerList}>
          {(rolesQuery.data ?? []).map((role) => (
            <Pressable
              key={role.id}
              style={[styles.roleChip, selectedRoleId === role.id && styles.roleChipActive]}
              onPress={() => setSelectedRoleId(role.id)}
            >
              <Text
                style={[
                  styles.roleChipText,
                  selectedRoleId === role.id && styles.roleChipTextActive,
                ]}
              >
                {role.name} ({role.scopeType})
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          style={[
            styles.primaryBtn,
            (!selectedRoleId || assignMutation.isPending) && styles.disabled,
          ]}
          disabled={!selectedRoleId || assignMutation.isPending}
          onPress={handleAssign}
        >
          <Text style={styles.primaryBtnText}>
            {assignMutation.isPending ? 'Assigning...' : 'Assign Selected Role'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Active Assignments</Text>
        {userRolesQuery.isLoading ? (
          <LoadingState label="Loading assignments..." />
        ) : (userRolesQuery.data ?? []).length === 0 ? (
          <Text style={styles.meta}>No active role assignments found.</Text>
        ) : (
          (userRolesQuery.data ?? []).map((a) => (
            <View key={a.id} style={styles.assignmentRow}>
              <View>
                <Text style={styles.roleName}>{a.roleName}</Text>
                <Text style={styles.meta}>
                  {a.roleKey} &bull; {a.scopeType}
                </Text>
              </View>
              <Pressable
                style={styles.dangerBtn}
                disabled={revokeMutation.isPending}
                onPress={() => revokeMutation.mutate(a.id)}
              >
                <Text style={styles.dangerBtnText}>Revoke</Text>
              </Pressable>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#f8fafc',
    gap: 12,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 8,
  },
  backLink: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  meta: {
    fontSize: 12,
    color: '#64748b',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
  },
  rolePickerList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  roleChip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  roleChipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  roleChipText: {
    fontSize: 12,
    color: '#334155',
  },
  roleChipTextActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.5,
  },
  assignmentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  roleName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  dangerBtn: {
    borderWidth: 1,
    borderColor: '#fecdd3',
    backgroundColor: '#fff1f2',
    borderRadius: 6,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  dangerBtnText: {
    color: '#be123c',
    fontSize: 11,
    fontWeight: '600',
  },
  errorText: {
    color: '#be123c',
    fontSize: 12,
  },
});
