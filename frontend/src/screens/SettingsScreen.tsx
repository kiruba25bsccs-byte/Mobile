import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { useAccessibility } from '../context/AccessibilityContext';
import { spacing } from '../theme/designSystem';
import { User } from '../types';

const FONT_SCALES = [
  { label: 'Default', value: 1 },
  { label: 'Large', value: 1.15 },
  { label: 'Extra Large', value: 1.3 },
];

export function SettingsScreen({
  user,
  onLogout,
  onOpenAuth,
}: {
  user?: User | null;
  onLogout?: () => void;
  onOpenAuth?: () => void;
}) {
  const {
    palette,
    fontScale,
    setFontScale,
    highContrast,
    setHighContrast,
    reducedMotion,
    setReducedMotion,
  } = useAccessibility();

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
      >
        Accessibility & Settings
      </Text>

      <Card>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.label, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
              High-Contrast Mode
            </Text>
            <Text style={[styles.hint, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
              Strengthens borders and text contrast for easier reading.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Toggle high-contrast mode"
            value={highContrast}
            onValueChange={setHighContrast}
          />
        </View>

        <View style={styles.row}>
          <View style={styles.rowText}>
            <Text style={[styles.label, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
              Reduced Motion
            </Text>
            <Text style={[styles.hint, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
              Minimizes UI transitions and animations.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Toggle reduced motion"
            value={reducedMotion}
            onValueChange={setReducedMotion}
          />
        </View>
      </Card>

      <Card>
        <Text style={[styles.label, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
          Text Size
        </Text>
        <View style={styles.scales}>
          {FONT_SCALES.map((scale) => (
            <AccessibleButton
              key={scale.label}
              label={scale.label}
              variant={fontScale === scale.value ? 'primary' : 'secondary'}
              onPress={() => setFontScale(scale.value)}
            />
          ))}
        </View>
      </Card>

      <Card>
        <Text style={[styles.label, { color: palette.textPrimary, fontSize: 16 * fontScale }]}>
          Account
        </Text>
        {user ? (
          <>
            <Text style={[styles.hint, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
              Signed in as {user.displayName} ({user.email})
            </Text>
            {onLogout ? (
              <AccessibleButton label="Log Out" variant="danger" onPress={onLogout} />
            ) : null}
          </>
        ) : (
          <>
            <Text style={[styles.hint, { color: palette.textSecondary, fontSize: 14 * fontScale }]}>
              Not signed in. Sign in to sync lectures and use protected API features.
            </Text>
            {onOpenAuth ? (
              <AccessibleButton label="Log In / Register" onPress={onOpenAuth} />
            ) : null}
          </>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontWeight: '600',
  },
  hint: {
    lineHeight: 20,
  },
  scales: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
