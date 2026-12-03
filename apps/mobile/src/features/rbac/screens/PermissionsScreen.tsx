import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { ApiClientError } from '../../../lib/api-client';
import { MobileForbiddenState } from '../components/Can';
import {
  useMobileEffectivePermissionsQuery,
  useMobileHasPermission,
  useMobilePermissionsQuery,
} from '../hooks';

export interface PermissionsScreenProps {
  onBack: () => void;
}

export function PermissionsScreen({ onBack }: PermissionsScreenProps) {
  const effectiveQuery = useMobileEffectivePermissionsQuery();
  const canReadPermissions = useMobileHasPermission('permission:read');
  const permissionsQuery = useMobilePermissionsQuery(canReadPermissions);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const permissions = useMemo(() => permissionsQuery.data ?? [], [permissionsQuery.data]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of permissions) set.add(p.resource);
    return Array.from(set).sort();
  }, [permissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return permissions.filter((p) => {
      if (selectedCategory !== 'all' && p.resource !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.key.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.resource.toLowerCase().includes(q)
      );
    });
  }, [permissions, search, selectedCategory]);

  if (effectiveQuery.isLoading) {
    return <LoadingState label="Checking permissions..." />;
  }

  if (!canReadPermissions) {
    return (
      <MobileForbiddenState
        title="Permission Registry Restricted"
        description="You need the permission:read permission to view the permission registry."
        onBack={onBack}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onBack}>
          <Text style={styles.backLink}>&larr; Back to Home</Text>
        </Pressable>
        <Text style={styles.title}>Permission Registry</Text>
        <Text style={styles.meta}>{permissions.length} canonical permissions</Text>
      </View>

      <View style={styles.card}>
        <TextInput
          style={styles.input}
          placeholder="Search permissions..."
          autoCapitalize="none"
          value={search}
          onChangeText={setSearch}
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsRow}>
          <Pressable
            style={[styles.chip, selectedCategory === 'all' && styles.chipActive]}
            onPress={() => setSelectedCategory('all')}
          >
            <Text style={[styles.chipText, selectedCategory === 'all' && styles.chipTextActive]}>
              All
            </Text>
          </Pressable>
          {categories.map((cat) => (
            <Pressable
              key={cat}
              style={[styles.chip, selectedCategory === cat && styles.chipActive]}
              onPress={() => setSelectedCategory(cat)}
            >
              <Text style={[styles.chipText, selectedCategory === cat && styles.chipTextActive]}>
                {cat}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {permissionsQuery.isLoading ? (
        <LoadingState label="Loading permissions..." />
      ) : permissionsQuery.isError ? (
        <ErrorState
          message={
            permissionsQuery.error instanceof ApiClientError
              ? permissionsQuery.error.message
              : 'Failed to load permissions'
          }
        />
      ) : filtered.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.meta}>No permissions match your filter.</Text>
        </View>
      ) : (
        filtered.map((perm) => (
          <View key={perm.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.permKey}>{perm.key}</Text>
              <Text style={styles.categoryBadge}>{perm.resource}</Text>
            </View>
            <Text style={styles.permDesc}>{perm.description}</Text>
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
    gap: 6,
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
  meta: {
    fontSize: 12,
    color: '#64748b',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    padding: 14,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  chipsRow: {
    flexDirection: 'row',
  },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginRight: 6,
  },
  chipActive: {
    backgroundColor: '#0f172a',
    borderColor: '#0f172a',
  },
  chipText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  permKey: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  categoryBadge: {
    fontSize: 11,
    backgroundColor: '#f1f5f9',
    color: '#334155',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  permDesc: {
    fontSize: 12,
    color: '#475569',
  },
});
