import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { DialogModal } from '../components/DialogModal';
import { InputField } from '../components/InputField';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { spacing } from '../theme/designSystem';

export function CaptureScreen() {
  const { palette, fontScale } = useAccessibility();
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [photosCount, setPhotosCount] = useState(0);
  const [dialogMessage, setDialogMessage] = useState<string | null>(null);

  const toggleRecording = () => {
    if (!title.trim()) {
      setTitleError('Enter a lecture title before starting capture.');
      return;
    }
    setTitleError('');
    setIsRecording((prev) => !prev);
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
      >
        Live Lecture Capture
      </Text>

      <Card>
        <InputField
          label="Lecture Title"
          placeholder="e.g., Accessibility in HCI - Week 3"
          value={title}
          onChangeText={(value) => {
            setTitle(value);
            if (titleError) setTitleError('');
          }}
          error={titleError}
        />

        <View style={styles.statusRow}>
          <StatusBadge
            label={isRecording ? 'Recording Audio (Visual Active)' : 'Mic Idle'}
            tone={isRecording ? 'warning' : 'neutral'}
          />
          <StatusBadge label={`Board Photos: ${photosCount}`} tone="neutral" />
        </View>

        <View style={styles.actions}>
          <AccessibleButton
            label={isRecording ? 'Stop Recording' : 'Start Recording'}
            variant={isRecording ? 'danger' : 'primary'}
            onPress={toggleRecording}
          />
          <AccessibleButton
            label="Add Board Photo"
            variant="secondary"
            onPress={() => {
              setPhotosCount((n) => n + 1);
              setDialogMessage(
                'Board photo placeholder added. Camera and image-picker integration connects here.',
              );
            }}
          />
        </View>
      </Card>

      <DialogModal
        visible={dialogMessage !== null}
        title="Board Capture"
        message={dialogMessage ?? ''}
        onClose={() => setDialogMessage(null)}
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
  title: {
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
});
