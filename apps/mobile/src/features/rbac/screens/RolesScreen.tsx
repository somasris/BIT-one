import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { MobileCan, MobileForbiddenState } from '../components/Can';
import {
  useMobileCreateRoleMutation,
  useMobileDeleteRoleMutation,
  useMobileEffectivePermissionsQuery,
  useMobileHasPermission,
  useMobileRolesQuery,
} from '../hooks';

export interface RolesScreenProps {
  onBack: () => void;
  onSelectRole: (roleId: string) => void;
}

export function RolesScreen({ onBack, onSelectRole }: RolesScreenProps) {
  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const canReadRoles = useMobileHasPermission('role:read');
  const rolesQuery = useMobileRolesQuery(undefined, canReadRoles);
  const createMutation = useMobileCreateRoleMutation();
  const deleteMutation = useMobileDeleteRoleMutation();

  const [showCreate, setShowCreate] = useState(false);
  const [roleKey, setRoleKey] = useState('');
  const [roleName, setRoleName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  if (effectiveQuery.isLoading) {
    return <LoadingState label="Checking permissions..." />;
  }

  if (!canReadRoles) {
    return (
      <MobileForbiddenState
        title="Roles Access Restricted"
        description="You need the role:read permission to view roles."
        onBack={onBack}
      />
    );
  }

  const handleCreate = async () => {
    setFormError(null);
    if (!roleKey.trim() || !roleName.trim()) {
      setFormError('Role key and name are required');
      return;
    }
    try {
      const created = await createMutation.mutateAsync({
        key: roleKey.trim().toLowerCase(),
        name: roleName.trim(),
        scopeType: 'platform',
        scopeId: null,
        permissionKeys: [],
      });
      setRoleKey('');
      setRoleName('');
      setShowCreate(false);
      onSelectRole(created.id);
    } catch (err) {
      setFormError(err instanceof ApiClientError ? err.message : 'Failed to create role');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack}>
          <Text style={styles.backLink}>&larr; Back to Home</Text>
        </Pressable>
        <Text style={styles.title}>Roles &amp; Permissions</Text>
        <MobileCan permission="role:create">
          <Pressable style={styles.primaryBtn} onPress={() => setShowCreate((v) => !v)}>
            <Text style={styles.primaryBtnText}>
              {showCreate ? 'Cancel' : 'Create Custom Role'}
            </Text>
          </Pressable>
        </MobileCan>
      </View>

      {showCreate && (
        <MobileCan permission="role:create">
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>New Custom Role</Text>
            {formError && <Text style={styles.errorText}>{formError}</Text>}
            <TextInput
              style={styles.input}
              placeholder="Role key (e.g. project_auditor)"
              autoCapitalize="none"
              value={roleKey}
              onChangeText={setRoleKey}
            />
            <TextInput
              style={styles.input}
              placeholder="Role name (e.g. Project Auditor)"
              value={roleName}
              onChangeText={setRoleName}
            />
            <Pressable
              style={styles.primaryBtn}
              disabled={createMutation.isPending}
              onPress={handleCreate}
            >
              <Text style={styles.primaryBtnText}>
                {createMutation.isPending ? 'Creating...' : 'Create Role'}
              </Text>
            </Pressable>
          </View>
        </MobileCan>
      )}

      {rolesQuery.isLoading ? (
        <LoadingState label="Loading roles..." />
      ) : rolesQuery.isError ? (
        <ErrorState
          message={
            rolesQuery.error instanceof ApiClientError
              ? rolesQuery.error.message
              : 'Failed to load roles'
          }
        />
      ) : (
        (rolesQuery.data ?? []).map((role) => (
          <View key={role.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.roleName}>{role.name}</Text>
              <Text style={styles.badge}>{role.scopeType}</Text>
              {role.isSystem && <Text style={styles.systemBadge}>System</Text>}
            </View>
            <Text style={styles.roleKey}>{role.key}</Text>
            <Text style={styles.meta}>{role.permissionCount ?? 0} permission(s)</Text>

            <View style={styles.actions}>
              <Pressable style={styles.secondaryBtn} onPress={() => onSelectRole(role.id)}>
                <Text style={styles.secondaryBtnText}>View Details</Text>
              </Pressable>
              {!role.isSystem && (
                <MobileCan permission="role:delete">
                  <Pressable
                    style={styles.dangerBtn}
                    disabled={deleteMutation.isPending}
                    onPress={() => deleteMutation.mutate(role.id)}
                  >
                    <Text style={styles.dangerBtnText}>Delete</Text>
                  </Pressable>
                </MobileCan>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    backgroundColor: '#f8fafc',
    gap: 12,
  },
  header: {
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
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 16,
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  roleName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  roleKey: {
    fontSize: 12,
    color: '#475569',
  },
  meta: {
    fontSize: 12,
    color: '#64748b',
  },
  badge: {
    backgroundColor: '#eef2ff',
    color: '#4338ca',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  systemBadge: {
    backgroundColor: '#fffbeb',
    color: '#b45309',
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  secondaryBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  dangerBtn: {
    borderWidth: 1,
    borderColor: '#fecdd3',
    backgroundColor: '#fff1f2',
    borderRadius: 8,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  dangerBtnText: {
    color: '#be123c',
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#ffffff',
  },
  errorText: {
    color: '#be123c',
    fontSize: 12,
  },
});
