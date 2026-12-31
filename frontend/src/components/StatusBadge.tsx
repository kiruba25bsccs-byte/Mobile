import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii } from '../theme/designSystem';

type Tone = 'success' | 'warning' | 'error' | 'neutral';

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { palette, fontScale } = useAccessibility();

  const colors: Record<Tone, { bg: string; text: string }> = {
    success: { bg: palette.successBg, text: palette.successText },
    warning: { bg: palette.warningBg, text: palette.warningText },
    error: { bg: palette.errorBg, text: palette.errorText },
    neutral: { bg: palette.primarySoft, text: palette.primaryDark },
  };

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.badge, { backgroundColor: colors[tone].bg }]}
    >
      <Text style={[styles.text, { color: colors[tone].text, fontSize: 13 * fontScale }]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
  },
  text: {
    fontWeight: '600',
  },
});
