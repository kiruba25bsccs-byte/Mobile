import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { InputField } from '../components/InputField';
import { NavTab } from '../components/NavigationShell';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { spacing } from '../theme/designSystem';
import { DashboardData, User } from '../types';

export function HomeScreen({
  user,
  onNavigate,
  onOpenAuth,
}: {
  user?: User | null;
  onNavigate: (tab: NavTab) => void;
  onOpenAuth?: () => void;
}) {
  const { palette, fontScale } = useAccessibility();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!user) {
      setData(null);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const result = await api.getDashboard();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (!user) {
    return (
      <ScrollView
        contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
      >
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
        >
          Welcome to LectureLens
        </Text>
        <EmptyState
          title="Sign in to view your dashboard"
          description="Your lectures, structured notes, saved definitions, and AI summaries are loaded securely from your account."
          actionLabel="Log In / Register"
          onAction={onOpenAuth}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <View style={styles.header}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
        >
          Welcome back, {data?.profile.displayName ?? user.displayName}
        </Text>
        <Text
          style={[
            styles.subtitle,
            { color: palette.textSecondary, fontSize: 15 * fontScale },
          ]}
        >
          {data?.profile.email ?? user.email}
        </Text>
      </View>

      <Card>
        <InputField
          label="Quick Search"
          placeholder="Search lectures, notes, transcripts, or board text..."
          value={searchText}
          onChangeText={setSearchText}
          onSubmitEditing={() => onNavigate('search')}
        />
        <View style={styles.quickActions}>
          <AccessibleButton label="Create Lecture" onPress={() => onNavigate('capture')} />
          <AccessibleButton
            label="Capture Lecture"
            variant="secondary"
            onPress={() => onNavigate('capture')}
          />
          <AccessibleButton
            label="View Notes"
            variant="secondary"
            onPress={() => onNavigate('search')}
          />
          <AccessibleButton
            label="Search"
            variant="secondary"
            onPress={() => onNavigate('search')}
          />
          <AccessibleButton
            label="Saved Items"
            variant="secondary"
            onPress={() => onNavigate('search')}
          />
          <AccessibleButton
            label="Profile"
            variant="secondary"
            onPress={() => onNavigate('settings')}
          />
        </View>
      </Card>

      {loading ? (
        <Card style={styles.centerCard}>
          <ActivityIndicator size="large" color={palette.primary} />
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Loading your dashboard...
          </Text>
        </Card>
      ) : null}

      {error ? (
        <Card>
          <StatusBadge label={error} tone="error" />
          <AccessibleButton label="Retry" onPress={() => void loadDashboard()} />
        </Card>
      ) : null}

      {data ? (
        <>
          <View style={styles.statsRow}>
            <Card style={styles.statCard}>
              <Text style={[styles.statValue, { color: palette.primary, fontSize: 28 * fontScale }]}>
                {data.stats.totalLectures}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
                Total Lectures
              </Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statValue, { color: palette.primary, fontSize: 28 * fontScale }]}>
                {data.stats.totalNotes}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
                Total Notes
              </Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={[styles.statValue, { color: palette.primary, fontSize: 28 * fontScale }]}>
                {data.stats.savedDefinitions}
              </Text>
              <Text style={[styles.statLabel, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
                Saved Definitions
              </Text>
            </Card>
          </View>

          <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
            Recent Lectures
          </Text>
          {data.recentLectures.length === 0 ? (
            <EmptyState
              title="No lectures yet"
              description="Capture your first classroom lecture to generate notes, summaries, and definitions."
              actionLabel="Capture First Lecture"
              onAction={() => onNavigate('capture')}
            />
          ) : (
            data.recentLectures.map((lecture) => (
              <Card key={lecture.id}>
                <View style={styles.itemRow}>
                  <Text
                    style={[
                      styles.itemTitle,
                      { color: palette.textPrimary, fontSize: 16 * fontScale },
                    ]}
                  >
                    {lecture.title}
                  </Text>
                  <StatusBadge label={lecture.status} tone="neutral" />
                </View>
                <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: 13 * fontScale }]}>
                  {new Date(lecture.lecture_date).toLocaleDateString()}
                </Text>
              </Card>
            ))
          )}

          {data.recentSummaries.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
                Recent Summaries
              </Text>
              {data.recentSummaries.map((item) => (
                <Card key={item.id}>
                  <Text style={[styles.itemTitle, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
                    {item.title}
                  </Text>
                  <Text style={[styles.subtitle, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
                    {item.summary}
                  </Text>
                </Card>
              ))}
            </>
          ) : null}

          {data.recentActivity.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
                Recent Activity
              </Text>
              <Card>
                {data.recentActivity.map((act) => (
                  <View key={`${act.type}-${act.id}`} style={styles.activityRow}>
                    <StatusBadge
                      label={act.type === 'note' ? 'Note' : 'Lecture'}
                      tone="neutral"
                    />
                    <Text
                      style={[
                        styles.activityText,
                        { color: palette.textPrimary, fontSize: 14 * fontScale },
                      ]}
                    >
                      {act.label}
                    </Text>
                  </View>
                ))}
              </Card>
            </>
          ) : null}
        </>
      ) : null}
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
    lineHeight: 20,
  },
  quickActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  centerCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statCard: {
    flex: 1,
    minWidth: 160,
    alignItems: 'center',
  },
  statValue: {
    fontWeight: '700',
  },
  statLabel: {
    fontWeight: '600',
    textAlign: 'center',
  },
  sectionTitle: {
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemTitle: {
    fontWeight: '700',
    flex: 1,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  activityText: {
    flex: 1,
    fontWeight: '500',
  },
});
