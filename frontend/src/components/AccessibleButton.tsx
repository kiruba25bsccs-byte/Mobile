import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii, touchTarget } from '../theme/designSystem';

interface AccessibleButtonProps {
  label: string;
  onPress: () => void;
  accessibilityHint?: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function AccessibleButton({
  label,
  onPress,
  accessibilityHint,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
}: AccessibleButtonProps) {
  const { palette, fontScale } = useAccessibility();
  const isDisabled = disabled || loading;

  const backgroundColor =
    variant === 'primary'
      ? palette.primary
      : variant === 'danger'
        ? palette.errorBg
        : palette.primarySoft;

  const textColor =
    variant === 'primary'
      ? '#FFFFFF'
      : variant === 'danger'
        ? palette.errorText
        : palette.primaryDark;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      activeOpacity={0.82}
      style={[
        styles.button,
        {
          backgroundColor,
          borderColor: variant === 'secondary' ? palette.primary : 'transparent',
          borderWidth: variant === 'secondary' ? 1.5 : 0,
          opacity: isDisabled ? 0.6 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.label, { color: textColor, fontSize: 16 * fontScale }]}>
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontWeight: '600',
  },
});
