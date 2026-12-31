import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii, spacing, touchTarget } from '../theme/designSystem';

interface InputFieldProps extends TextInputProps {
  label: string;
  error?: string;
}

export function InputField({ label, error, style, ...props }: InputFieldProps) {
  const { palette, fontScale, highContrast } = useAccessibility();
  return (
    <View style={styles.wrapper}>
      <Text
        style={[
          styles.label,
          { color: palette.textPrimary, fontSize: 14 * fontScale },
        ]}
      >
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.textSecondary}
        style={[
          styles.input,
          {
            backgroundColor: palette.surface,
            color: palette.textPrimary,
            borderColor: error ? palette.errorText : palette.border,
            borderWidth: highContrast ? 2 : 1.5,
            fontSize: 16 * fontScale,
          },
          style,
        ]}
        {...props}
      />
      {error ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[
            styles.error,
            { color: palette.errorText, fontSize: 13 * fontScale },
          ]}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  label: {
    fontWeight: '600',
  },
  input: {
    minHeight: touchTarget.minHeight,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  error: {
    fontWeight: '500',
  },
});
