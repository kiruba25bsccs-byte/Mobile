import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii, spacing } from '../theme/designSystem';
import { AccessibleButton } from './AccessibleButton';

interface DialogModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onClose: () => void;
}

export function DialogModal({
  visible,
  title,
  message,
  confirmLabel = 'Got it',
  onClose,
}: DialogModalProps) {
  const { palette, fontScale } = useAccessibility();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View
          accessibilityViewIsModal
          style={[
            styles.dialog,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.title, { color: palette.textPrimary, fontSize: 20 * fontScale }]}>
            {title}
          </Text>
          <Text
            style={[
              styles.message,
              { color: palette.textSecondary, fontSize: 15 * fontScale },
            ]}
          >
            {message}
          </Text>
          <AccessibleButton label={confirmLabel} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radii.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontWeight: '700',
  },
  message: {
    lineHeight: 22,
  },
});
