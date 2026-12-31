import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface AccessibleButtonProps {
  label: string;
  onPress: () => void;
  accessibilityHint?: string;
  variant?: 'primary' | 'secondary';
}

export function AccessibleButton({
  label,
  onPress,
  accessibilityHint,
  variant = 'primary',
}: AccessibleButtonProps) {
  const isPrimary = variant === 'primary';
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
      ]}
    >
      <Text style={[styles.label, isPrimary ? styles.primaryText : styles.secondaryText]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: '#177B86',
  },
  secondary: {
    backgroundColor: '#E3F2F3',
    borderWidth: 1,
    borderColor: '#177B86',
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
  },
  primaryText: {
    color: '#FFFFFF',
  },
  secondaryText: {
    color: '#0D4D54',
  },
});
