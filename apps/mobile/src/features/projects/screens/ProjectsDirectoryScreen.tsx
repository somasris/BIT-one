import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import { useMobileProjectsQuery } from '../hooks';

export interface ProjectsDirectoryScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreateProject: () => void;
  onSelectProject: (projectId: string) => void;
}

export function ProjectsDirectoryScreen({
  workspaceId,
  onBack,
  onCreateProject,
  onSelectProject,
}: ProjectsDirectoryScreenProps) {
  const [q, setQ] = useState('');
  const [membership, setMembership] = useState<'all' | 'mine'>('all');
  const [archived, setArchived] = useState<'active' | 'archived'>('active');

  const projectsQuery = useMobileProjectsQuery(workspaceId, {
    q: q.trim() || undefined,
    membership,
    archived,
    page: 1,
    limit: 50,
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Projects</Text>
        <View style={styles.headerActions}>
          <MobileCan permission="project:create" scopeType="workspace" scopeId={workspaceId}>
            <Pressable style={authStyles.primaryButton} onPress={onCreateProject}>
              <Text style={authStyles.primaryButtonText}>New</Text>
            </Pressable>
          </MobileCan>
          <Pressable style={authStyles.secondaryButton} onPress={onBack}>
            <Text style={authStyles.secondaryButtonText}>Back</Text>
          </Pressable>
        </View>
      </View>

      <TextInput
        style={authStyles.input}
        placeholder="Search projects..."
        value={q}
        onChangeText={setQ}
      />

      <View style={styles.filterRow}>
        <Pressable
          style={[styles.chip, membership === 'all' && styles.chipActive]}
          onPress={() => setMembership('all')}
        >
          <Text style={[styles.chipText, membership === 'all' && styles.chipTextActive]}>
            All Projects
          </Text>
        </Pressable>
        <Pressable
          style={[styles.chip, membership === 'mine' && styles.chipActive]}
          onPress={() => setMembership('mine')}
        >
          <Text style={[styles.chipText, membership === 'mine' && styles.chipTextActive]}>
            My Projects
          </Text>
        </Pressable>
        <Pressable
          style={[styles.chip, archived === 'archived' && styles.chipActive]}
          onPress={() => setArchived(archived === 'active' ? 'archived' : 'active')}
        >
          <Text style={[styles.chipText, archived === 'archived' && styles.chipTextActive]}>
            {archived === 'archived' ? 'Archived' : 'Unarchived'}
          </Text>
        </Pressable>
      </View>

      {projectsQuery.isLoading ? (
        <LoadingState label="Loading projects..." />
      ) : projectsQuery.isError ? (
        <ErrorState
          message={getMobileErrorMessage(projectsQuery.error, 'Failed to load projects.')}
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : !projectsQuery.data || projectsQuery.data.items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No projects found.</Text>
        </View>
      ) : (
        projectsQuery.data.items.map((project) => (
          <Pressable
            key={project.id}
            style={styles.card}
            onPress={() => onSelectProject(project.id)}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{project.name}</Text>
              <Text style={styles.badge}>
                {project.status.replace('_', ' ')} · {project.visibility}
              </Text>
            </View>
            {project.description ? (
              <Text style={styles.cardSub} numberOfLines={2}>
                {project.description}
              </Text>
            ) : null}
            <Text style={styles.metaText}>
              {project.memberCount} members
              {project.owner ? ` · Owner: ${project.owner.displayName}` : ''}
              {project.isArchived ? ' · Archived' : ''}
            </Text>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerActions: { flexDirection: 'row', gap: 8 },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  filterRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  chipTextActive: { color: '#ffffff' },
  card: {
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 6,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: '600', color: '#0f172a', flex: 1 },
  badge: { fontSize: 11, color: '#475569', fontWeight: '600', textTransform: 'uppercase' },
  cardSub: { fontSize: 13, color: '#475569' },
  metaText: { fontSize: 12, color: '#64748b' },
  emptyBox: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 14, color: '#64748b' },
});
