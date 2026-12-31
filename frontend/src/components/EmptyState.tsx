import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { spacing } from '../theme/designSystem';
import { AccessibleButton } from './AccessibleButton';
import { Card } from './Card';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  const { palette, fontScale } = useAccessibility();
  return (
    <Card style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: palette.primarySoft }]}>
        <Text style={[styles.iconText, { color: palette.primary }]}>LL</Text>
      </View>
      <Text style={[styles.title, { color: palette.textPrimary, fontSize: 18 * fontScale }]}>
        {title}
      </Text>
      <Text
        style={[
          styles.description,
          { color: palette.textSecondary, fontSize: 15 * fontScale },
        ]}
      >
        {description}
      </Text>
      {actionLabel && onAction ? (
        <AccessibleButton label={actionLabel} onPress={onAction} style={styles.cta} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  iconText: {
    fontSize: 20,
    fontWeight: '700',
  },
  title: {
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 420,
  },
  cta: {
    marginTop: spacing.sm,
  },
});
