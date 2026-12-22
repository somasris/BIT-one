import { useState } from 'react';
import { addDaysToIsoDate } from '@bitone/shared';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import { useMobileWorkspaceAvailabilityCalendarQuery } from '../hooks';

export interface AvailabilityCalendarScreenProps {
  workspaceId: string;
  onBack: () => void;
  onSelectMember: (membershipId: string) => void;
}

export function AvailabilityCalendarScreen({
  workspaceId,
  onBack,
  onSelectMember,
}: AvailabilityCalendarScreenProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [anchorDate, setAnchorDate] = useState(today);
  const to = addDaysToIsoDate(anchorDate, 6);

  const calQuery = useMobileWorkspaceAvailabilityCalendarQuery(workspaceId, {
    from: anchorDate,
    to,
  });

  if (calQuery.isLoading) {
    return <LoadingState label="Loading team availability..." />;
  }

  if (calQuery.isError || !calQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(calQuery.error, 'Failed to load team availability.')}
        onRetry={() => void calQuery.refetch()}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Team Availability</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={authStyles.secondaryButton}
          onPress={() => setAnchorDate(addDaysToIsoDate(anchorDate, -7))}
        >
          <Text style={authStyles.secondaryButtonText}>Prev Week</Text>
        </Pressable>
        <Pressable style={authStyles.secondaryButton} onPress={() => setAnchorDate(today)}>
          <Text style={authStyles.secondaryButtonText}>Today</Text>
        </Pressable>
        <Pressable
          style={authStyles.secondaryButton}
          onPress={() => setAnchorDate(addDaysToIsoDate(anchorDate, 7))}
        >
          <Text style={authStyles.secondaryButtonText}>Next Week</Text>
        </Pressable>
      </View>

      <Text style={styles.meta}>
        {anchorDate} → {to} ({calQuery.data.timezone})
      </Text>

      {calQuery.data.members.map((m) => (
        <Pressable
          key={m.membershipId}
          style={styles.card}
          onPress={() => onSelectMember(m.membershipId)}
        >
          <Text style={styles.name}>{m.displayName}</Text>
          <Text style={styles.meta}>
            {m.days.map((d) => `${d.date.slice(5)}: ${d.status}`).join(' · ')}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  name: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 12, color: '#475569' },
});
