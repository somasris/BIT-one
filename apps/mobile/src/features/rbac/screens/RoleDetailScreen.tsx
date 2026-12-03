import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { MobileForbiddenState } from '../components/Can';
import {
  useMobileEffectivePermissionsQuery,
  useMobileHasPermission,
  useMobileRoleDetailQuery,
} from '../hooks';

export interface RoleDetailScreenProps {
  roleId: string;
  onBack: () => void;
}

export function RoleDetailScreen({ roleId, onBack }: RoleDetailScreenProps) {
  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const canReadRoles = useMobileHasPermission('role:read');
  const roleQuery = useMobileRoleDetailQuery(roleId, canReadRoles);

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
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Permissions ({role.permissions.length})</Text>
        {role.permissions.length === 0 ? (
          <Text style={styles.meta}>No permissions assigned.</Text>
        ) : (
          role.permissions.map((p) => (
            <View key={p.key} style={styles.permRow}>
              <Text style={styles.permKey}>{p.key}</Text>
              <Text style={styles.permDesc}>{p.description}</Text>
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
  desc: {
    fontSize: 13,
    color: '#334155',
  },
  permRow: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  permKey: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  permDesc: {
    fontSize: 12,
    color: '#64748b',
  },
});
