import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobilePeopleDirectoryQuery } from '../../people-groups/hooks';
import { MobileCan } from '../../rbac/components/Can';
import {
  useMobileArchiveResponsibilityMutation,
  useMobileAssignResponsibilityMutation,
  useMobileEndResponsibilityAssignmentMutation,
  useMobileResponsibilityAssignmentsQuery,
  useMobileResponsibilityDetailQuery,
  useMobileTransferResponsibilityMutation,
  useMobileUnarchiveResponsibilityMutation,
} from '../hooks';

export interface ResponsibilityDetailScreenProps {
  workspaceId: string;
  responsibilityId: string;
  onBack: () => void;
  onEdit: () => void;
  onSelectPerson: (membershipId: string) => void;
}

export function ResponsibilityDetailScreen({
  workspaceId,
  responsibilityId,
  onBack,
  onEdit,
  onSelectPerson,
}: ResponsibilityDetailScreenProps) {
  const [includeHistory, setIncludeHistory] = useState(false);
  const [selectedMembershipId, setSelectedMembershipId] = useState('');
  const [isInCharge, setIsInCharge] = useState(false);
  const [transferAssignmentId, setTransferAssignmentId] = useState<string | null>(null);

  const detailQuery = useMobileResponsibilityDetailQuery(workspaceId, responsibilityId);
  const assignmentsQuery = useMobileResponsibilityAssignmentsQuery(
    workspaceId,
    responsibilityId,
    includeHistory,
  );
  const peopleQuery = useMobilePeopleDirectoryQuery(workspaceId, { status: 'active', limit: 50 });

  const archiveMutation = useMobileArchiveResponsibilityMutation(workspaceId, responsibilityId);
  const unarchiveMutation = useMobileUnarchiveResponsibilityMutation(workspaceId, responsibilityId);
  const assignMutation = useMobileAssignResponsibilityMutation(workspaceId, responsibilityId);
  const transferMutation = useMobileTransferResponsibilityMutation(workspaceId, responsibilityId);
  const endMutation = useMobileEndResponsibilityAssignmentMutation(workspaceId, responsibilityId);

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading responsibility..." />;
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <ErrorState
        title="Could not load responsibility"
        message={getMobileErrorMessage(detailQuery.error)}
        onRetry={() => void detailQuery.refetch()}
      />
    );
  }

  const resp = detailQuery.data;
  const members = peopleQuery.data?.items ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{resp.name}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <Text style={styles.metaText}>
        {resp.category} ·{' '}
        {resp.scopeType === 'group' && resp.scopeName ? resp.scopeName : 'Workspace'} ·{' '}
        {resp.status}
      </Text>
      {resp.description ? <Text style={styles.descText}>{resp.description}</Text> : null}

      <MobileCan permission="responsibility:assign" scopeType="workspace" scopeId={workspaceId}>
        <View style={styles.actionRow}>
          {resp.status !== 'archived' ? (
            <>
              <Pressable style={authStyles.secondaryButton} onPress={onEdit}>
                <Text style={authStyles.secondaryButtonText}>Edit</Text>
              </Pressable>
              <Pressable
                style={authStyles.secondaryButton}
                onPress={() => void archiveMutation.mutateAsync()}
              >
                <Text style={styles.dangerText}>Archive</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              style={authStyles.primaryButton}
              onPress={() => void unarchiveMutation.mutateAsync()}
            >
              <Text style={authStyles.primaryButtonText}>Unarchive</Text>
            </Pressable>
          )}
        </View>

        {resp.status === 'active' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Assign Member</Text>
            <View style={styles.chipRow}>
              {members.map((m) => (
                <Pressable
                  key={m.membershipId}
                  style={[
                    styles.chip,
                    selectedMembershipId === m.membershipId && styles.chipActive,
                  ]}
                  onPress={() => setSelectedMembershipId(m.membershipId)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedMembershipId === m.membershipId && styles.chipTextActive,
                    ]}
                  >
                    {m.displayName}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              style={[styles.chip, isInCharge && styles.chipActive]}
              onPress={() => setIsInCharge((v) => !v)}
            >
              <Text style={[styles.chipText, isInCharge && styles.chipTextActive]}>
                {isInCharge ? 'In-Charge: Yes' : 'In-Charge: No'}
              </Text>
            </Pressable>
            {assignMutation.isError && (
              <Text style={styles.dangerText}>{getMobileErrorMessage(assignMutation.error)}</Text>
            )}
            <Pressable
              style={authStyles.primaryButton}
              disabled={!selectedMembershipId || assignMutation.isPending}
              onPress={() => {
                if (!selectedMembershipId) return;
                void assignMutation
                  .mutateAsync({ membershipId: selectedMembershipId, isInCharge })
                  .then(() => {
                    setSelectedMembershipId('');
                    setIsInCharge(false);
                  });
              }}
            >
              <Text style={authStyles.primaryButtonText}>Assign</Text>
            </Pressable>
          </View>
        )}
      </MobileCan>

      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.sectionTitle}>Assignments</Text>
          <Pressable onPress={() => setIncludeHistory((v) => !v)}>
            <Text style={styles.linkText}>{includeHistory ? 'Hide History' : 'Show History'}</Text>
          </Pressable>
        </View>

        {(assignmentsQuery.data?.items ?? []).map((a) => (
          <View key={a.id} style={styles.assignmentRow}>
            <Pressable onPress={() => onSelectPerson(a.membershipId)}>
              <Text style={styles.memberName}>
                {a.displayName} {a.isInCharge ? '(In-Charge)' : ''}
              </Text>
              <Text style={styles.metaText}>
                Status: {a.status}
                {a.endReason ? ` (${a.endReason})` : ''}
              </Text>
            </Pressable>

            <MobileCan
              permission="responsibility:assign"
              scopeType="workspace"
              scopeId={workspaceId}
            >
              {(a.status === 'active' || a.status === 'scheduled') && resp.status === 'active' && (
                <View style={styles.actionRow}>
                  <Pressable
                    style={styles.smallBtn}
                    onPress={() => setTransferAssignmentId((cur) => (cur === a.id ? null : a.id))}
                  >
                    <Text style={styles.smallBtnText}>Transfer</Text>
                  </Pressable>
                  <Pressable
                    style={styles.smallBtn}
                    onPress={() =>
                      void endMutation.mutateAsync({
                        assignmentId: a.id,
                        body: { reason: 'manual_end' },
                      })
                    }
                  >
                    <Text style={styles.dangerText}>End</Text>
                  </Pressable>
                </View>
              )}

              {transferAssignmentId === a.id && (
                <View style={styles.chipRow}>
                  {members
                    .filter((m) => m.membershipId !== a.membershipId)
                    .map((m) => (
                      <Pressable
                        key={m.membershipId}
                        style={styles.chip}
                        onPress={() =>
                          void transferMutation
                            .mutateAsync({
                              assignmentId: a.id,
                              body: { targetMembershipId: m.membershipId },
                            })
                            .then(() => setTransferAssignmentId(null))
                        }
                      >
                        <Text style={styles.chipText}>Transfer to {m.displayName}</Text>
                      </Pressable>
                    ))}
                </View>
              )}
            </MobileCan>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  metaText: { fontSize: 12, color: '#64748b' },
  descText: { fontSize: 14, color: '#334155' },
  actionRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  card: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 14,
    backgroundColor: '#ffffff',
    gap: 10,
  },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#f8fafc',
  },
  chipActive: { backgroundColor: '#0f172a', borderColor: '#0f172a' },
  chipText: { fontSize: 12, color: '#334155' },
  chipTextActive: { color: '#ffffff', fontWeight: '600' },
  assignmentRow: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    gap: 6,
  },
  memberName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  smallBtn: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  smallBtnText: { fontSize: 12, color: '#334155' },
  dangerText: { fontSize: 12, color: '#b91c1c' },
  linkText: { fontSize: 12, color: '#2563eb', fontWeight: '500' },
});
