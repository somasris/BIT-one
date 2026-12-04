import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { updateProjectSchema } from '@bitone/shared';
import type { ProjectStatus, ProjectVisibility } from '@bitone/types';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { MobileCan } from '../../rbac/components/Can';
import {
  useMobileArchiveProjectMutation,
  useMobileProjectDetailQuery,
  useMobileRestoreProjectMutation,
  useMobileUpdateProjectMutation,
} from '../hooks';

export interface EditProjectScreenProps {
  workspaceId: string;
  projectId: string;
  onBack: () => void;
}

export function EditProjectScreen({ workspaceId, projectId, onBack }: EditProjectScreenProps) {
  const projectQuery = useMobileProjectDetailQuery(workspaceId, projectId);
  const updateMutation = useMobileUpdateProjectMutation(workspaceId, projectId);
  const archiveMutation = useMobileArchiveProjectMutation(workspaceId, projectId);
  const restoreMutation = useMobileRestoreProjectMutation(workspaceId, projectId);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<ProjectVisibility>('public');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const project = projectQuery.data?.project;

  useEffect(() => {
    if (project) {
      setName(project.name);
      setDescription(project.description ?? '');
      setVisibility(project.visibility as ProjectVisibility);
      setStatus(project.status as ProjectStatus);
      setStartDate(project.startDate ?? '');
      setTargetDate(project.targetDate ?? '');
    }
  }, [project]);

  if (projectQuery.isLoading) {
    return <LoadingState label="Loading project..." />;
  }

  if (projectQuery.isError || !project) {
    return (
      <ErrorState
        message={getMobileErrorMessage(projectQuery.error, 'Project not found.')}
        onRetry={() => void projectQuery.refetch()}
      />
    );
  }

  const handleSave = async () => {
    setErrorMsg(null);
    const parsed = updateProjectSchema.safeParse({
      name,
      description: description.trim() || null,
      visibility,
      status,
      startDate: startDate.trim() || null,
      targetDate: targetDate.trim() || null,
    });
    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid project input.');
      return;
    }

    try {
      await updateMutation.mutateAsync(parsed.data);
      onBack();
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to update project.'));
    }
  };

  const handleArchiveToggle = async () => {
    setErrorMsg(null);
    try {
      if (project.isArchived) {
        await restoreMutation.mutateAsync();
      } else {
        await archiveMutation.mutateAsync();
      }
      onBack();
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to update archival state.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Edit Project</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      <Text style={styles.label}>Name</Text>
      <TextInput
        style={authStyles.input}
        editable={!project.isArchived}
        value={name}
        onChangeText={setName}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[authStyles.input, styles.multiline]}
        multiline
        editable={!project.isArchived}
        value={description}
        onChangeText={setDescription}
      />

      <Text style={styles.label}>Visibility</Text>
      <View style={styles.chipRow}>
        {(['public', 'private'] as const).map((v) => (
          <Pressable
            key={v}
            disabled={project.isArchived}
            style={[styles.chip, visibility === v && styles.chipActive]}
            onPress={() => setVisibility(v)}
          >
            <Text style={[styles.chipText, visibility === v && styles.chipTextActive]}>{v}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Status</Text>
      <View style={styles.chipRow}>
        {(['planned', 'active', 'on_hold', 'completed'] as const).map((s) => (
          <Pressable
            key={s}
            disabled={project.isArchived}
            style={[styles.chip, status === s && styles.chipActive]}
            onPress={() => setStatus(s)}
          >
            <Text style={[styles.chipText, status === s && styles.chipTextActive]}>
              {s.replace('_', ' ')}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Start Date (YYYY-MM-DD)</Text>
      <TextInput
        style={authStyles.input}
        editable={!project.isArchived}
        value={startDate}
        onChangeText={setStartDate}
      />

      <Text style={styles.label}>Target Date (YYYY-MM-DD)</Text>
      <TextInput
        style={authStyles.input}
        editable={!project.isArchived}
        value={targetDate}
        onChangeText={setTargetDate}
      />

      {!project.isArchived ? (
        <Pressable
          style={authStyles.primaryButton}
          disabled={updateMutation.isPending}
          onPress={() => void handleSave()}
        >
          <Text style={authStyles.primaryButtonText}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
          </Text>
        </Pressable>
      ) : null}

      <MobileCan permission="project:delete" scopeType="project" scopeId={projectId}>
        <Pressable
          style={authStyles.secondaryButton}
          disabled={archiveMutation.isPending || restoreMutation.isPending}
          onPress={() => void handleArchiveToggle()}
        >
          <Text style={authStyles.secondaryButtonText}>
            {project.isArchived ? 'Restore Project' : 'Archive Project'}
          </Text>
        </Pressable>
      </MobileCan>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 10 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  label: { fontSize: 13, fontWeight: '600', color: '#334155', marginTop: 4 },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  chipRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 12, color: '#334155', fontWeight: '600', textTransform: 'capitalize' },
  chipTextActive: { color: '#ffffff' },
  errorText: { color: '#b91c1c', fontSize: 13 },
});
