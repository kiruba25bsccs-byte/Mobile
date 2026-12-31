import React, { useMemo, useState } from 'react';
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

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

interface AuthScreenProps {
  initialMode: 'login' | 'register';
  onSuccess: (user: User) => void;
  onBack: () => void;
}

function getPasswordStrength(password: string): { label: string; valid: boolean } {
  if (!password) return { label: '', valid: false };
  const checks = [
    password.length >= 8,
    /[A-Z]/.test(password),
    /[a-z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ];
  const passed = checks.filter(Boolean).length;
  if (passed === 5) return { label: 'Strong password', valid: true };
  if (passed >= 3) return { label: 'Medium — add upper, lower, number & symbol', valid: false };
  return { label: 'Weak — min 8 chars with upper, lower, number & symbol', valid: false };
}

export function AuthScreen({ initialMode, onSuccess, onBack }: AuthScreenProps) {
  const { palette, fontScale } = useAccessibility();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => getPasswordStrength(password), [password]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError('');
    setInfo('');
  };

  const handleSubmit = async () => {
    setError('');
    setInfo('');

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setError('Enter a valid email address.');
        return;
      }
      setLoading(true);
      try {
        const res = await api.forgotPassword(email.trim());
        setInfo(res.message);
        if (res.devResetToken) {
          setResetToken(res.devResetToken);
        }
        setMode('reset');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to start password reset.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'reset') {
      if (!resetToken.trim()) {
        setError('Enter your password reset token.');
        return;
      }
      if (!strength.valid) {
        setError('Choose a strong password (8+ chars, upper, lower, number, symbol).');
        return;
      }
      setLoading(true);
      try {
        const res = await api.resetPassword({
          token: resetToken.trim(),
          newPassword: password,
        });
        setPassword('');
        setResetToken('');
        setInfo(res.message);
        setMode('login');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reset password.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Enter your password.');
      return;
    }
    if (mode === 'register') {
      if (!displayName.trim()) {
        setError('Enter your full name.');
        return;
      }
      if (!strength.valid) {
        setError('Choose a strong password (8+ chars, upper, lower, number, symbol).');
        return;
      }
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

  const titles: Record<AuthMode, string> = {
    login: 'Log In to LectureLens',
    register: 'Create Your Account',
    forgot: 'Forgot Password',
    reset: 'Reset Password',
  };

  const submitLabels: Record<AuthMode, string> = {
    login: 'Log In',
    register: 'Create Account',
    forgot: 'Send Reset Token',
    reset: 'Reset Password',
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
          {titles[mode]}
        </Text>

        {error ? <StatusBadge label={error} tone="error" /> : null}
        {info ? <StatusBadge label={info} tone="success" /> : null}

        {mode === 'register' ? (
          <InputField
            label="Full Name"
            placeholder="e.g., Jordan Lee"
            value={displayName}
            onChangeText={setDisplayName}
            autoCapitalize="words"
          />
        ) : null}

        {(mode === 'login' || mode === 'register' || mode === 'forgot') ? (
          <InputField
            label="Email"
            placeholder="you@university.edu"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        ) : null}

        {mode === 'reset' ? (
          <InputField
            label="Reset Token"
            placeholder="Paste reset token"
            value={resetToken}
            onChangeText={setResetToken}
            autoCapitalize="none"
          />
        ) : null}

        {mode !== 'forgot' ? (
          <View style={styles.passwordGroup}>
            <InputField
              label={mode === 'reset' ? 'New Password' : 'Password'}
              placeholder="Enter password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPassword}
            />
            <AccessibleButton
              label={showPassword ? 'Hide Password' : 'Show Password'}
              variant="secondary"
              onPress={() => setShowPassword((prev) => !prev)}
            />
            {(mode === 'register' || mode === 'reset') && strength.label ? (
              <StatusBadge
                label={strength.label}
                tone={strength.valid ? 'success' : 'warning'}
              />
            ) : null}
          </View>
        ) : null}

        <AccessibleButton
          label={submitLabels[mode]}
          loading={loading}
          onPress={handleSubmit}
        />

        <View style={styles.switchRow}>
          {mode === 'login' && (
            <>
              <AccessibleButton
                label="Forgot Password?"
                variant="secondary"
                onPress={() => switchMode('forgot')}
              />
              <AccessibleButton
                label="Need an account? Register"
                variant="secondary"
                onPress={() => switchMode('register')}
              />
            </>
          )}
          {mode === 'register' && (
            <AccessibleButton
              label="Already have an account? Log In"
              variant="secondary"
              onPress={() => switchMode('login')}
            />
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <AccessibleButton
              label="Back to Log In"
              variant="secondary"
              onPress={() => switchMode('login')}
            />
          )}
          <AccessibleButton label="Back to Welcome" variant="secondary" onPress={onBack} />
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
  passwordGroup: {
    gap: spacing.xs,
  },
  switchRow: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
