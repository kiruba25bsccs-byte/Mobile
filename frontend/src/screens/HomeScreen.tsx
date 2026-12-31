import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AccessibleButton } from '../components/AccessibleButton';
import { api } from '../services/api';

export function HomeScreen() {
  const [status, setStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  const checkBackend = async () => {
    setStatus('checking');
    try {
      await api.health();
      setStatus('online');
    } catch {
      setStatus('offline');
    }
  };

  useEffect(() => {
    void checkBackend();
  }, []);

  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>
        LectureLens
      </Text>
      <Text style={styles.subtitle}>
        Accessible lecture capture, board OCR, speech transcription, and AI-structured notes.
      </Text>
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.badge,
          status === 'online'
            ? styles.badgeOnline
            : status === 'offline'
              ? styles.badgeOffline
              : styles.badgeChecking,
        ]}
      >
        <Text style={styles.badgeText}>
          Backend status:{' '}
          {status === 'online'
            ? 'Connected'
            : status === 'offline'
              ? 'Offline / unreachable'
              : 'Checking...'}
        </Text>
      </View>
      <AccessibleButton
        label="Retry Backend Connection"
        accessibilityHint="Checks whether the LectureLens REST API is reachable."
        onPress={checkBackend}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F9F8',
    gap: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#0D4D54',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    color: '#1F3A3D',
    maxWidth: 460,
  },
  badge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  badgeOnline: {
    backgroundColor: '#D6F5E3',
  },
  badgeOffline: {
    backgroundColor: '#FDE2E1',
  },
  badgeChecking: {
    backgroundColor: '#E6ECEC',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#102527',
  },
});
