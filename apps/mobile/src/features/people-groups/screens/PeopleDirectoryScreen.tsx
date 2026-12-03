import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobilePeopleDirectoryQuery } from '../hooks';

export interface PeopleDirectoryScreenProps {
  workspaceId: string;
  onBack: () => void;
  onSelectPerson: (membershipId: string) => void;
}

export function PeopleDirectoryScreen({
  workspaceId,
  onBack,
  onSelectPerson,
}: PeopleDirectoryScreenProps) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const directoryQuery = useMobilePeopleDirectoryQuery(workspaceId, {
    q: q.trim() || undefined,
    status: 'active',
    page,
    limit: 20,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>People Directory</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <TextInput
        style={authStyles.input}
        placeholder="Search people by name, email, title..."
        value={q}
        onChangeText={(text) => {
          setQ(text);
          setPage(1);
        }}
      />

      {directoryQuery.isLoading ? (
        <LoadingState label="Loading people..." />
      ) : directoryQuery.isError || !directoryQuery.data ? (
        <ErrorState
          title="Unable to load people"
          message={
            directoryQuery.isError
              ? getMobileErrorMessage(directoryQuery.error)
              : 'Access denied or unavailable.'
          }
          onRetry={() => void directoryQuery.refetch()}
        />
      ) : directoryQuery.data.items.length === 0 ? (
        <View style={authStyles.card}>
          <Text style={styles.name}>No people found</Text>
          <Text style={styles.meta}>Try adjusting your search.</Text>
        </View>
      ) : (
        <>
          {directoryQuery.data.items.map((person) => (
            <Pressable
              key={person.membershipId}
              style={authStyles.card}
              onPress={() => onSelectPerson(person.membershipId)}
            >
              <Text style={styles.name}>{person.displayName}</Text>
              <Text style={styles.meta}>{person.email}</Text>
              {person.jobTitle || person.department ? (
                <Text style={styles.sub}>
                  {[person.jobTitle, person.department].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
              <Text style={styles.meta}>
                {person.roles.map((r) => r.roleName).join(', ') || 'Member'} · {person.groupCount}{' '}
                groups
              </Text>
            </Pressable>
          ))}

          <View style={styles.paginationRow}>
            <Pressable
              style={authStyles.secondaryButton}
              disabled={page <= 1}
              onPress={() => setPage((p) => Math.max(1, p - 1))}
            >
              <Text style={authStyles.secondaryButtonText}>Prev</Text>
            </Pressable>
            <Text style={styles.meta}>
              Page {directoryQuery.data.meta.page} /{' '}
              {Math.max(1, directoryQuery.data.meta.totalPages)}
            </Text>
            <Pressable
              style={authStyles.secondaryButton}
              disabled={page >= directoryQuery.data.meta.totalPages}
              onPress={() => setPage((p) => p + 1)}
            >
              <Text style={authStyles.secondaryButtonText}>Next</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 12, backgroundColor: '#f8fafc', flexGrow: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a' },
  name: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  sub: { fontSize: 13, color: '#334155', marginTop: 4 },
  meta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  paginationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
