import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { NavTab } from '../components/NavigationShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { spacing } from '../theme/designSystem';

export function HomeScreen({ onNavigate }: { onNavigate: (tab: NavTab) => void }) {
  const { palette, fontScale } = useAccessibility();
  const [status, setStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  const checkBackend = async () => {
    setStatus('checking');
    try {
      await api.health();
      setStatus('online');
    } catch {
      setStatus('offline');
    }
  };

  useEffect(() => {
    void checkBackend();
  }, []);

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
        >
          Welcome to LectureLens
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: palette.textSecondary, fontSize: 16 * fontScale },
          ]}
        >
          Capture classroom boards and speech, then review clear, searchable notes.
        </Text>
      </View>

      <View style={styles.cardRow}>
        <Card style={styles.flexCard}>
          <StatusBadge
            label={
              status === 'online'
                ? 'API Connected'
                : status === 'offline'
                  ? 'API Offline'
                  : 'Checking API...'
            }
            tone={
              status === 'online'
                ? 'success'
                : status === 'offline'
                  ? 'error'
                  : 'neutral'
            }
          />
          <Text style={[styles.cardTitle, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
            Quick Capture
          </Text>
          <Text style={[styles.cardBody, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
            Start recording audio with visual level feedback and snap board photos.
          </Text>
          <View style={styles.actions}>
            <AccessibleButton
              label="Start Capture"
              onPress={() => onNavigate('capture')}
            />
            <AccessibleButton
              label="Retry API"
              variant="secondary"
              onPress={checkBackend}
            />
          </View>
        </Card>
      </View>

      <EmptyState
        title="No lectures yet"
        description="Your captured lectures, transcripts, board text, and AI-generated notes will appear here."
        actionLabel="Capture First Lecture"
        onAction={() => onNavigate('capture')}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    lineHeight: 24,
  },
  cardRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  flexCard: {
    flex: 1,
    minWidth: 280,
  },
  cardTitle: {
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  cardBody: {
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
