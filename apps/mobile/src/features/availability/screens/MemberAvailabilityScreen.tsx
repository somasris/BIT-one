import { addDaysToIsoDate, AVAILABILITY_DAY_LABELS } from '@bitone/shared';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileMemberAvailabilityQuery } from '../hooks';

export interface MemberAvailabilityScreenProps {
  workspaceId: string;
  membershipId: string;
  onBack: () => void;
}

export function MemberAvailabilityScreen({
  workspaceId,
  membershipId,
  onBack,
}: MemberAvailabilityScreenProps) {
  const today = new Date().toISOString().slice(0, 10);
  const availQuery = useMobileMemberAvailabilityQuery(workspaceId, membershipId, {
    from: today,
    to: addDaysToIsoDate(today, 13),
  });

  if (availQuery.isLoading) {
    return <LoadingState label="Loading member availability..." />;
  }

  if (availQuery.isError || !availQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(availQuery.error, 'Member availability unavailable.')}
        onRetry={() => void availQuery.refetch()}
      />
    );
  }

  const avail = availQuery.data;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{avail.displayName}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <Text style={styles.meta}>Timezone: {avail.timezone}</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Upcoming 14 Days</Text>
        {avail.days.map((d) => (
          <Text key={d.date} style={styles.meta}>
            {d.date} ({AVAILABILITY_DAY_LABELS[d.dayOfWeek].slice(0, 3)}): {d.status}
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Upcoming Exceptions</Text>
        {avail.upcomingExceptions.length === 0 ? (
          <Text style={styles.meta}>No upcoming exceptions.</Text>
        ) : (
          avail.upcomingExceptions.map((ex) => (
            <Text key={ex.id} style={styles.meta}>
              • {ex.kind} ({ex.allDayStartDate ?? ex.startAt?.slice(0, 10)})
              {ex.isReasonRedacted ? ' — Reason private' : ex.reason ? ` — ${ex.reason}` : ''}
            </Text>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  meta: { fontSize: 13, color: '#475569' },
});
