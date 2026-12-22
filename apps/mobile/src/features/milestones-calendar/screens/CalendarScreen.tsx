import { useState } from 'react';
import { addDaysToIsoDate } from '@bitone/shared';
import type { CalendarScopeFilter } from '@bitone/types';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ErrorState, LoadingState } from '../../../components/FeedbackStates';
import { getMobileErrorMessage } from '../../../lib/api-client';
import { authStyles } from '../../auth/components/AuthScreenShell';
import {
  useMobileCalendarFeedQuery,
  useMobileCreateCalendarEventMutation,
  useMobileUpcomingDeadlinesQuery,
} from '../hooks';

export interface CalendarScreenProps {
  workspaceId: string;
  onBack: () => void;
  onOpenMilestone: (milestoneId: string) => void;
  onOpenTask: (taskId: string) => void;
  onOpenEvent: (eventId: string) => void;
}

export function CalendarScreen({
  workspaceId,
  onBack,
  onOpenMilestone,
  onOpenTask,
  onOpenEvent,
}: CalendarScreenProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [scope, setScope] = useState<CalendarScopeFilter>('workspace');
  const [anchorDate, setAnchorDate] = useState(today);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(today);
  const [visibility, setVisibility] = useState<'public' | 'private'>('public');

  const from = addDaysToIsoDate(anchorDate, -3);
  const to = addDaysToIsoDate(anchorDate, 10);

  const feedQuery = useMobileCalendarFeedQuery(workspaceId, {
    from,
    to,
    scope,
    includeArchived: false,
  });
  const upcomingQuery = useMobileUpcomingDeadlinesQuery(workspaceId, {
    days: 14,
    limit: 5,
    includeOverdue: true,
  });
  const createEventMutation = useMobileCreateCalendarEventMutation(workspaceId);

  const handleCreate = async () => {
    if (!title.trim()) return;
    await createEventMutation.mutateAsync({
      title: title.trim(),
      scopeType: 'workspace',
      visibility,
      isAllDay: true,
      allDayStartDate: eventDate,
      allDayEndDate: addDaysToIsoDate(eventDate, 1),
    });
    setTitle('');
    setShowCreate(false);
  };

  if (feedQuery.isLoading) {
    return <LoadingState label="Loading calendar..." />;
  }

  if (feedQuery.isError || !feedQuery.data) {
    return (
      <ErrorState
        message={getMobileErrorMessage(feedQuery.error, 'Failed to load calendar.')}
        onRetry={() => void feedQuery.refetch()}
      />
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Calendar</Text>
        <Pressable style={authStyles.secondaryButton} onPress={onBack}>
          <Text style={authStyles.secondaryButtonText}>Back</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={scope === 'workspace' ? authStyles.primaryButton : authStyles.secondaryButton}
          onPress={() => setScope('workspace')}
        >
          <Text
            style={
              scope === 'workspace'
                ? authStyles.primaryButtonText
                : authStyles.secondaryButtonText
            }
          >
            Workspace
          </Text>
        </Pressable>
        <Pressable
          style={scope === 'me' ? authStyles.primaryButton : authStyles.secondaryButton}
          onPress={() => setScope('me')}
        >
          <Text
            style={scope === 'me' ? authStyles.primaryButtonText : authStyles.secondaryButtonText}
          >
            My Calendar
          </Text>
        </Pressable>
        <Pressable
          style={authStyles.secondaryButton}
          onPress={() => setShowCreate((v) => !v)}
        >
          <Text style={authStyles.secondaryButtonText}>
            {showCreate ? 'Close' : '+ Event'}
          </Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        <Pressable
          style={authStyles.secondaryButton}
          onPress={() => setAnchorDate(addDaysToIsoDate(anchorDate, -7))}
        >
          <Text style={authStyles.secondaryButtonText}>Prev 7d</Text>
        </Pressable>
        <Pressable style={authStyles.secondaryButton} onPress={() => setAnchorDate(today)}>
          <Text style={authStyles.secondaryButtonText}>Today</Text>
        </Pressable>
        <Pressable
          style={authStyles.secondaryButton}
          onPress={() => setAnchorDate(addDaysToIsoDate(anchorDate, 7))}
        >
          <Text style={authStyles.secondaryButtonText}>Next 7d</Text>
        </Pressable>
      </View>

      {showCreate ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>New All-Day Event</Text>
          <TextInput
            style={authStyles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Event title"
          />
          <TextInput
            style={authStyles.input}
            value={eventDate}
            onChangeText={setEventDate}
            placeholder="YYYY-MM-DD"
          />
          <View style={styles.row}>
            <Pressable
              style={
                visibility === 'public' ? authStyles.primaryButton : authStyles.secondaryButton
              }
              onPress={() => setVisibility('public')}
            >
              <Text
                style={
                  visibility === 'public'
                    ? authStyles.primaryButtonText
                    : authStyles.secondaryButtonText
                }
              >
                Public
              </Text>
            </Pressable>
            <Pressable
              style={
                visibility === 'private' ? authStyles.primaryButton : authStyles.secondaryButton
              }
              onPress={() => setVisibility('private')}
            >
              <Text
                style={
                  visibility === 'private'
                    ? authStyles.primaryButtonText
                    : authStyles.secondaryButtonText
                }
              >
                Private
              </Text>
            </Pressable>
          </View>
          <Pressable style={authStyles.primaryButton} onPress={() => void handleCreate()}>
            <Text style={authStyles.primaryButtonText}>Save Event</Text>
          </Pressable>
        </View>
      ) : null}

      <Text style={styles.sectionTitle}>
        Agenda ({from} to {to} · {feedQuery.data.timezone})
      </Text>
      {feedQuery.data.items.length === 0 ? (
        <Text style={styles.meta}>No scheduled items in this window.</Text>
      ) : (
        feedQuery.data.items.map((item) => (
          <Pressable
            key={`${item.kind}-${item.id}`}
            style={styles.card}
            onPress={() => {
              if (item.kind === 'milestone') onOpenMilestone(item.id);
              else if (item.kind === 'task') onOpenTask(item.id);
              else onOpenEvent(item.id);
            }}
          >
            <Text style={styles.badge}>
              {item.kind.toUpperCase()} · {item.startDate}
              {item.isOverdue ? ' · OVERDUE' : ''}
            </Text>
            <Text style={styles.itemTitle}>{item.title}</Text>
            {item.projectName ? <Text style={styles.meta}>{item.projectName}</Text> : null}
          </Pressable>
        ))
      )}

      {(upcomingQuery.data?.items ?? []).length > 0 ? (
        <View style={styles.upcomingBox}>
          <Text style={styles.sectionTitle}>Upcoming Deadlines</Text>
          {upcomingQuery.data!.items.map((item) => (
            <Text key={`up-${item.kind}-${item.id}`} style={styles.meta}>
              • [{item.kind}] {item.title} ({item.endDate ?? item.startDate})
            </Text>
          ))}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  badge: { fontSize: 11, fontWeight: '700', color: '#2563eb' },
  itemTitle: { fontSize: 15, fontWeight: '600', color: '#0f172a' },
  meta: { fontSize: 13, color: '#475569' },
  upcomingBox: { marginTop: 8, gap: 4 },
});
