import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { radii, spacing } from '../theme/designSystem';

interface Slide {
  badge: string;
  title: string;
  description: string;
  highlight: string;
}

const SLIDES: Slide[] = [
  {
    badge: 'Welcome',
    title: 'Welcome to LectureLens',
    description:
      'Designed specifically for hearing-impaired students, LectureLens turns classroom lectures into clear, structured, and accessible study notes.',
    highlight: 'Visual-first • No audio-only cues • Built for Web & Android',
  },
  {
    badge: 'Board Capture',
    title: 'Capture Classroom Boards',
    description:
      'Photograph whiteboards, chalkboards, or projected slides during class. OCR automatically extracts text and links it to the exact lecture moment.',
    highlight: 'Works with handwriting, diagrams, and angled board photos',
  },
  {
    badge: 'Transcription',
    title: 'Lecture Audio Transcription',
    description:
      'Record the lecturer with a visual microphone level indicator so you always know audio is being captured, then convert speech into readable transcripts.',
    highlight: 'Live visual mic status • Clear timestamped segments',
  },
  {
    badge: 'AI Notes',
    title: 'Automatic Notes & AI Summaries',
    description:
      'LectureLens combines board text and transcripts to generate concise summaries, key concepts, structured sections, and action items.',
    highlight: 'Easy-to-scan bullet points • Highlighted deadlines & definitions',
  },
  {
    badge: 'Search & Share',
    title: 'Searchable, Shareable & Accessible',
    description:
      'Instantly search across all notes, transcripts, and board text. Share read-only links with classmates or tutors, and customize text size and contrast.',
    highlight: 'High-contrast mode • Adjustable font scale • Keyboard friendly',
  },
];

interface OnboardingScreenProps {
  onGetStarted: () => void;
  onLogin: () => void;
  onRegister: () => void;
}

export function OnboardingScreen({
  onGetStarted,
  onLogin,
  onRegister,
}: OnboardingScreenProps) {
  const { palette, fontScale } = useAccessibility();
  const [step, setStep] = useState(0);
  const current = SLIDES[step];
  const isLast = step === SLIDES.length - 1;

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.brand, { color: palette.primaryDark, fontSize: 20 * fontScale }]}>
          LectureLens
        </Text>
        <AccessibleButton
          label="Skip"
          variant="secondary"
          onPress={onGetStarted}
          accessibilityHint="Skips the introduction and opens the app."
        />
      </View>

      <Card style={styles.card}>
        <StatusBadge label={current.badge} tone="neutral" />
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 28 * fontScale }]}
        >
          {current.title}
        </Text>
        <Text
          style={[
            styles.description,
            { color: palette.textSecondary, fontSize: 16 * fontScale },
          ]}
        >
          {current.description}
        </Text>
        <View style={[styles.highlightBox, { backgroundColor: palette.primarySoft }]}>
          <Text
            style={[
              styles.highlightText,
              { color: palette.primaryDark, fontSize: 14 * fontScale },
            ]}
          >
            {current.highlight}
          </Text>
        </View>

        <View
          accessibilityLabel={`Step ${step + 1} of ${SLIDES.length}`}
          style={styles.dotsRow}
        >
          {SLIDES.map((s, idx) => (
            <View
              key={s.badge}
              style={[
                styles.dot,
                {
                  width: idx === step ? 28 : 10,
                  backgroundColor: idx === step ? palette.primary : palette.border,
                },
              ]}
            />
          ))}
        </View>

        <View style={styles.navButtons}>
          {step > 0 ? (
            <AccessibleButton
              label="Back"
              variant="secondary"
              onPress={() => setStep((s) => s - 1)}
            />
          ) : null}
          {!isLast ? (
            <AccessibleButton
              label="Next"
              onPress={() => setStep((s) => s + 1)}
              style={styles.flexBtn}
            />
          ) : (
            <AccessibleButton
              label="Get Started"
              onPress={onGetStarted}
              style={styles.flexBtn}
            />
          )}
        </View>
      </Card>

      <View style={styles.authRow}>
        <AccessibleButton
          label="Log In"
          variant="secondary"
          onPress={onLogin}
          style={styles.flexBtn}
        />
        <AccessibleButton
          label="Create Account"
          variant="secondary"
          onPress={onRegister}
          style={styles.flexBtn}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
    gap: spacing.lg,
    maxWidth: 720,
    width: '100%',
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    fontWeight: '700',
  },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
  },
  title: {
    fontWeight: '700',
    lineHeight: 36,
  },
  description: {
    lineHeight: 24,
  },
  highlightBox: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  highlightText: {
    fontWeight: '600',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  dot: {
    height: 10,
    borderRadius: radii.pill,
  },
  navButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  authRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
    minWidth: 140,
  },
});
