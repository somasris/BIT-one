import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileCalendarEventQuery,
  useMobileDeleteCalendarEventMutation,
} from '../hooks';

export interface CalendarEventDetailScreenProps {
  workspaceId: string;
  eventId: string;
  onBack: () => void;
}

export function CalendarEventDetailScreen({
  workspaceId,
  eventId,
  onBack,
}: CalendarEventDetailScreenProps) {
  const eventQuery = useMobileCalendarEventQuery(workspaceId, eventId);
  const deleteMutation = useMobileDeleteCalendarEventMutation(workspaceId);

  if (eventQuery.isLoading) {
    return <LoadingState label="Loading event..." />;
  }

  if (eventQuery.isError || !eventQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(eventQuery.error, 'Calendar event not found.')}
        onRetry={() => void eventQuery.refetch()}
      />
    );
  }

  const event = eventQuery.data;

  const handleDelete = async () => {
    await deleteMutation.mutateAsync(event.id);
    onBack();
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{event.title}</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.meta}>
          Scope: {event.scopeType} · Visibility: {event.visibility}
        </Text>
        {event.isAllDay ? (
          <Text style={styles.meta}>
            All-Day: {event.allDayStartDate} to {event.allDayEndDate} (exclusive)
          </Text>
        ) : (
          <Text style={styles.meta}>
            Time: {event.startAt} – {event.endAt}
          </Text>
        )}
        <Text style={styles.body}>{event.description || 'No description provided.'}</Text>
      </View>

      {event.canDelete ? (
        <Pressable style={styles.dangerButton} onPress={() => void handleDelete()}>
          <Text style={styles.dangerText}>Delete Event</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 20, fontWeight: '700', color: '#0f172a', flex: 1 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  meta: { fontSize: 13, color: '#475569' },
  body: { fontSize: 14, color: '#0f172a' },
  dangerButton: {
    backgroundColor: '#dc2626',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  dangerText: { color: '#ffffff', fontWeight: '700' },
});
