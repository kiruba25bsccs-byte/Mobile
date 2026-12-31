import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii, spacing } from '../theme/designSystem';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
}

export function Card({ children, style }: CardProps) {
  const { palette, highContrast } = useAccessibility();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          borderWidth: highContrast ? 2 : 1,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
});
