import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { PermissionEffect } from '@bitone/types';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { MobileCan, MobileForbiddenState } from '../components/Can';
import {
  useMobileEffectivePermissionsQuery,
  useMobileHasPermission,
  useMobilePermissionsQuery,
  useMobileRoleDetailQuery,
  useMobileSetRolePermissionsMutation,
  useMobileUpdateRoleMutation,
} from '../hooks';

export interface RoleDetailScreenProps {
  roleId: string;
  onBack: () => void;
}

export function RoleDetailScreen({ roleId, onBack }: RoleDetailScreenProps) {
  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const canReadRoles = useMobileHasPermission('role:read');
  const canUpdateRole = useMobileHasPermission('role:update');
  const canReadPermissions = useMobileHasPermission('permission:read');
  const canAssignPermissions = useMobileHasPermission('permission:assign');

  const roleQuery = useMobileRoleDetailQuery(roleId, canReadRoles);
  const permissionsQuery = useMobilePermissionsQuery(canReadPermissions);
  const updateRoleMutation = useMobileUpdateRoleMutation(roleId);
  const setPermissionsMutation = useMobileSetRolePermissionsMutation(roleId);

  const [selectedEffects, setSelectedEffects] = useState<Record<string, PermissionEffect>>({});
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  useEffect(() => {
    if (roleQuery.data) {
      const initial: Record<string, PermissionEffect> = {};
      for (const p of roleQuery.data.permissions) {
        initial[p.key] = p.effect;
      }
      setSelectedEffects(initial);
      setEditName(roleQuery.data.name);
      setEditDesc(roleQuery.data.description ?? '');
    }
  }, [roleQuery.data]);

  const catalog = useMemo(
    (): Array<{
      id: string;
      key: string;
      resource: string;
      action: string;
      description: string;
    }> => permissionsQuery.data ?? roleQuery.data?.permissions ?? [],
    [permissionsQuery.data, roleQuery.data?.permissions],
  );

  const groupedCatalog = useMemo(() => {
    const groups = new Map<string, typeof catalog>();
    for (const perm of catalog) {
      const list = groups.get(perm.resource) ?? [];
      list.push(perm);
      groups.set(perm.resource, list);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [catalog]);

  if (effectiveQuery.isLoading) {
    return <LoadingState label="Checking permissions..." />;
  }

  if (!canReadRoles) {
    return (
      <MobileForbiddenState
        title="Role Details Restricted"
        description="You need the role:read permission to inspect role details."
        onBack={onBack}
      />
    );
  }

  if (roleQuery.isLoading) {
    return <LoadingState label="Loading role details..." />;
  }

  if (roleQuery.isError || !roleQuery.data) {
    return (
      <ErrorState
        message={
          roleQuery.error instanceof ApiClientError
            ? roleQuery.error.message
            : 'Failed to load role'
        }
      />
    );
  }

  const role = roleQuery.data;
  const isEditable = !role.isSystem && canAssignPermissions;
  const canEditMetadata = !role.isSystem && canUpdateRole;

  const togglePermission = (key: string) => {
    if (!isEditable) return;
    setSelectedEffects((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = 'allow';
      }
      return next;
    });
  };

  const handleSavePermissions = async () => {
    setSaveMessage(null);
    setSaveError(null);
    try {
      const permissions = Object.entries(selectedEffects).map(([key, effect]) => ({
        key,
        effect,
      }));
      await setPermissionsMutation.mutateAsync({ permissions });
      setSaveMessage('Role permissions updated.');
    } catch (err) {
      setSaveError(
        err instanceof ApiClientError ? err.message : 'Failed to update role permissions',
      );
    }
  };

  const handleSaveMetadata = async () => {
    if (editName.trim().length < 2) return;
    await updateRoleMutation.mutateAsync({
      name: editName.trim(),
      description: editDesc.trim() || null,
    });
    setIsEditing(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <Pressable onPress={onBack}>
          <Text style={styles.backLink}>&larr; Back to Roles</Text>
        </Pressable>
        <Text style={styles.title}>{role.name}</Text>
        <Text style={styles.meta}>
          {role.key} &bull; {role.scopeType}
          {role.isSystem ? ' • Immutable System Role' : ''}
        </Text>
        {role.description && <Text style={styles.desc}>{role.description}</Text>}
        {canEditMetadata && (
          <Pressable style={styles.secondaryBtn} onPress={() => setIsEditing((v) => !v)}>
            <Text style={styles.secondaryBtnText}>{isEditing ? 'Cancel Edit' : 'Edit Role'}</Text>
          </Pressable>
        )}
        {isEditing && canEditMetadata && (
          <View style={styles.editBox}>
            <TextInput
              style={styles.input}
              value={editName}
              onChangeText={setEditName}
              placeholder="Role name"
            />
            <TextInput
              style={styles.input}
              value={editDesc}
              onChangeText={setEditDesc}
              placeholder="Description"
            />
            <Pressable
              style={styles.primaryBtn}
              disabled={updateRoleMutation.isPending}
              onPress={handleSaveMetadata}
            >
              <Text style={styles.primaryBtnText}>
                {updateRoleMutation.isPending ? 'Saving...' : 'Save Role Details'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Permissions</Text>
          {isEditable && (
            <MobileCan permission="permission:assign">
              <Pressable
                style={styles.primaryBtn}
                disabled={setPermissionsMutation.isPending}
                onPress={handleSavePermissions}
              >
                <Text style={styles.primaryBtnText}>
                  {setPermissionsMutation.isPending ? 'Saving...' : 'Save Permissions'}
                </Text>
              </Pressable>
            </MobileCan>
          )}
        </View>

        {saveMessage && <Text style={styles.successText}>{saveMessage}</Text>}
        {saveError && <Text style={styles.errorText}>{saveError}</Text>}

        {groupedCatalog.map(([category, perms]) => (
          <View key={category} style={styles.categoryGroup}>
            <Text style={styles.categoryHeading}>
              {category.toUpperCase()} ({perms.length})
            </Text>
            {perms.map((p) => {
              const checked = Boolean(selectedEffects[p.key]);
              return (
                <Pressable
                  key={p.key}
                  disabled={!isEditable}
                  onPress={() => togglePermission(p.key)}
                  style={[styles.permRow, checked && styles.permRowSelected]}
                >
                  <Text style={styles.permKey}>
                    {checked ? '☑ ' : '☐ '}
                    {p.key}
                  </Text>
                  <Text style={styles.permDesc}>{p.description}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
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
  desc: {
    fontSize: 13,
    color: '#334155',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editBox: {
    gap: 8,
    marginTop: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  primaryBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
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
    alignSelf: 'flex-start',
  },
  secondaryBtnText: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '600',
  },
  categoryGroup: {
    marginTop: 10,
    gap: 6,
  },
  categoryHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  permRow: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    padding: 10,
  },
  permRowSelected: {
    borderColor: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  permKey: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  permDesc: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  successText: {
    fontSize: 12,
    color: '#047857',
  },
  errorText: {
    fontSize: 12,
    color: '#be123c',
  },
});
