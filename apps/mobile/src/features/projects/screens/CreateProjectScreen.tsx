import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { createProjectSchema, normalizeProjectSlug } from '@bitone/shared';
import type { ProjectStatus, ProjectVisibility } from '@bitone/types';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileCreateProjectMutation } from '../hooks';

export interface CreateProjectScreenProps {
  workspaceId: string;
  onBack: () => void;
  onCreated: (projectId: string) => void;
}

export function CreateProjectScreen({ workspaceId, onBack, onCreated }: CreateProjectScreenProps) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<ProjectVisibility>('public');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const createMutation = useMobileCreateProjectMutation(workspaceId);

  const handleSubmit = async () => {
    setErrorMsg(null);
    const parsed = createProjectSchema.safeParse({
      name,
      slug: slug.trim() || undefined,
      description: description.trim() || null,
      visibility,
      status,
      startDate: startDate.trim() || null,
      targetDate: targetDate.trim() || null,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message ?? 'Invalid project fields.');
      return;
    }

    try {
      const res = await createMutation.mutateAsync(parsed.data);
      onCreated(res.project.id);
    } catch (err) {
      setErrorMsg(getMobileErrorMessage(err, 'Failed to create project.'));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>New Project</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      <Text style={styles.label}>Project Name</Text>
      <TextInput
        style={authStyles.input}
        placeholder="e.g., Core Rollout"
        value={name}
        onChangeText={(val) => {
          setName(val);
          if (!slug) setSlug(normalizeProjectSlug(val));
        }}
      />

      <Text style={styles.label}>Slug</Text>
      <TextInput
        style={authStyles.input}
        placeholder="core-rollout"
        value={slug}
        autoCapitalize="none"
        onChangeText={setSlug}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        style={[authStyles.input, styles.multiline]}
        multiline
        placeholder="Goals and deliverables..."
        value={description}
        onChangeText={setDescription}
      />

      <Text style={styles.label}>Visibility</Text>
      <View style={styles.chipRow}>
        {(['public', 'private'] as const).map((v) => (
          <Pressable
            key={v}
            style={[styles.chip, visibility === v && styles.chipActive]}
            onPress={() => setVisibility(v)}
          >
            <Text style={[styles.chipText, visibility === v && styles.chipTextActive]}>{v}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.label}>Initial Status</Text>
      <View style={styles.chipRow}>
        {(['planned', 'active', 'on_hold', 'completed'] as const).map((s) => (
          <Pressable
            key={s}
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
        placeholder="2026-12-01"
        value={startDate}
        onChangeText={setStartDate}
      />

      <Text style={styles.label}>Target Completion Date (YYYY-MM-DD)</Text>
      <TextInput
        style={authStyles.input}
        placeholder="2026-12-31"
        value={targetDate}
        onChangeText={setTargetDate}
      />

      <Pressable
        style={authStyles.primaryButton}
        disabled={createMutation.isPending}
        onPress={() => void handleSubmit()}
      >
        <Text style={authStyles.primaryButtonText}>
          {createMutation.isPending ? 'Creating...' : 'Create Project'}
        </Text>
      </Pressable>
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
