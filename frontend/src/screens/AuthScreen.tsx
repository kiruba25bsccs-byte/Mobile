import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { Card } from '../components/Card';
import { InputField } from '../components/InputField';
import { StatusBadge } from '../components/StatusBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { api } from '../services/api';
import { spacing } from '../theme/designSystem';
import { User } from '../types';
import { tokenStorage } from '../utils/tokenStorage';

interface AuthScreenProps {
  initialMode: 'login' | 'register';
  onSuccess: (user: User) => void;
  onBack: () => void;
}

export function AuthScreen({ initialMode, onSuccess, onBack }: AuthScreenProps) {
  const { palette, fontScale } = useAccessibility();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'register' && !displayName.trim()) {
      setError('Please enter your name.');
      return;
    }

    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await api.login({ email: email.trim(), password })
          : await api.register({
              email: email.trim(),
              password,
              displayName: displayName.trim(),
            });

      await tokenStorage.setToken(result.token);
      onSuccess(result.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[styles.container, { backgroundColor: palette.background }]}
    >
      <Card style={styles.card}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: palette.textPrimary, fontSize: 26 * fontScale }]}
        >
          {mode === 'login' ? 'Log In to LectureLens' : 'Create Your Account'}
        </Text>

        {error ? <StatusBadge label={error} tone="error" /> : null}

        {mode === 'register' ? (
          <InputField
            label="Full Name"
            placeholder="e.g., Jordan Lee"
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
          />
        ) : null}

        <InputField
          label="Email"
          placeholder="you@university.edu"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <InputField
          label="Password"
          placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Your password'}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        <AccessibleButton
          label={mode === 'login' ? 'Log In' : 'Create Account'}
          loading={loading}
          onPress={handleSubmit}
        />

        <View style={styles.switchRow}>
          <AccessibleButton
            label={
              mode === 'login'
                ? 'Need an account? Register'
                : 'Already have an account? Log In'
            }
            variant="secondary"
            onPress={() => {
              setMode((m) => (m === 'login' ? 'register' : 'login'));
              setError('');
            }}
          />
          <AccessibleButton label="Back" variant="secondary" onPress={onBack} />
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: spacing.lg,
    justifyContent: 'center',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    gap: spacing.md,
    padding: spacing.xl,
  },
  title: {
    fontWeight: '700',
  },
  switchRow: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
