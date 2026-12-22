import { useEffect, useState } from 'react';
import { addDaysToIsoDate, AVAILABILITY_DAY_LABELS } from '@bitone/shared';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileCreateAvailabilityExceptionMutation,
  useMobileDeleteAvailabilityExceptionMutation,
  useMobileMyAvailabilityQuery,
  useMobileReplaceWeeklyScheduleMutation,
} from '../hooks';

export interface MyAvailabilityScreenProps {
  workspaceId: string;
  onBack: () => void;
  onTeamCalendar: () => void;
}

export function MyAvailabilityScreen({
  workspaceId,
  onBack,
  onTeamCalendar,
}: MyAvailabilityScreenProps) {
  const today = new Date().toISOString().slice(0, 10);
  const availQuery = useMobileMyAvailabilityQuery(workspaceId, {
    from: today,
    to: addDaysToIsoDate(today, 6),
  });
  const saveSchedule = useMobileReplaceWeeklyScheduleMutation(workspaceId);
  const createEx = useMobileCreateAvailabilityExceptionMutation(workspaceId);
  const deleteEx = useMobileDeleteAvailabilityExceptionMutation(workspaceId);

  const [slots, setSlots] = useState<Array<{ dayOfWeek: number; startTime: string; endTime: string }>>([]);
  const [showExForm, setShowExForm] = useState(false);
  const [exDate, setExDate] = useState(today);
  const [exReason, setExReason] = useState('');

  useEffect(() => {
    if (!availQuery.data) return;
    setSlots(
      availQuery.data.scheduleSlots.map((s) => ({
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
      })),
    );
  }, [availQuery.data]);

  if (availQuery.isLoading) {
    return <LoadingState label="Loading availability..." />;
  }

  if (availQuery.isError || !availQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(availQuery.error, 'Failed to load availability.')}
        onRetry={() => void availQuery.refetch()}
      />
    );
  }

  const avail = availQuery.data;

  const toggleWeekday = (dayOfWeek: number) => {
    const exists = slots.some((s) => s.dayOfWeek === dayOfWeek);
    if (exists) {
      setSlots((prev) => prev.filter((s) => s.dayOfWeek !== dayOfWeek));
    } else {
      setSlots((prev) => [...prev, { dayOfWeek, startTime: '09:00', endTime: '17:00' }]);
    }
  };

  const handleAddException = async () => {
    await createEx.mutateAsync({
      kind: 'unavailable',
      isAllDay: true,
      allDayStartDate: exDate,
      allDayEndDate: addDaysToIsoDate(exDate, 1),
      reason: exReason.trim() || null,
      isReasonPrivate: true,
    });
    setExReason('');
    setShowExForm(false);
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>My Availability</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable style={authStyles.secondaryButton} onPress={onTeamCalendar}>
          <Text style={authStyles.secondaryButtonText}>Team Availability</Text>
        </Pressable>
        <Pressable
          style={authStyles.primaryButton}
          onPress={() => setShowExForm((v) => !v)}
        >
          <Text style={authStyles.primaryButtonText}>{showExForm ? 'Close' : '+ Exception'}</Text>
        </Pressable>
      </View>

      {showExForm ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add Unavailable Day</Text>
          <TextInput
            style={authStyles.input}
            value={exDate}
            onChangeText={setExDate}
            placeholder="YYYY-MM-DD"
          />
          <TextInput
            style={authStyles.input}
            value={exReason}
            onChangeText={setExReason}
            placeholder="Private reason (optional)"
          />
          <Pressable style={authStyles.primaryButton} onPress={() => void handleAddException()}>
            <Text style={authStyles.primaryButtonText}>Save Exception</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Weekly Schedule (Tap to toggle 09:00–17:00)</Text>
        {([1, 2, 3, 4, 5, 6, 7] as const).map((day) => {
          const active = slots.some((s) => s.dayOfWeek === day);
          return (
            <Pressable
              key={day}
              style={styles.dayRow}
              onPress={() => toggleWeekday(day)}
            >
              <Text style={styles.dayLabel}>{AVAILABILITY_DAY_LABELS[day]}</Text>
              <Text style={styles.meta}>{active ? '09:00–17:00' : 'Unavailable'}</Text>
            </Pressable>
          );
        })}
        <Pressable
          style={authStyles.primaryButton}
          onPress={() => void saveSchedule.mutateAsync({ slots })}
        >
          <Text style={authStyles.primaryButtonText}>Save Weekly Schedule</Text>
        </Pressable>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Upcoming 7 Days ({avail.timezone})</Text>
        {avail.days.map((d) => (
          <Text key={d.date} style={styles.meta}>
            {d.date} ({AVAILABILITY_DAY_LABELS[d.dayOfWeek].slice(0, 3)}): {d.status}
          </Text>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Upcoming Exceptions ({avail.upcomingExceptions.length})</Text>
        {avail.upcomingExceptions.map((ex) => (
          <View key={ex.id} style={styles.exRow}>
            <Text style={styles.meta}>
              {ex.kind}: {ex.allDayStartDate ?? ex.startAt?.slice(0, 10)}
              {ex.reason ? ` (${ex.reason})` : ''}
            </Text>
            <Pressable onPress={() => void deleteEx.mutateAsync(ex.id)}>
              <Text style={styles.deleteText}>Delete</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  dayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  dayLabel: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 13, color: '#475569' },
  exRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  deleteText: { fontSize: 12, color: '#dc2626', fontWeight: '600' },
});
