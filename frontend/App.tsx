import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationShell, NavTab } from './src/components/NavigationShell';
import { AccessibilityProvider } from './src/context/AccessibilityContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { onboardingStorage } from './src/utils/onboardingStorage';

type Flow = 'loading' | 'onboarding' | 'login' | 'register' | 'app';

export default function App() {
  const [flow, setFlow] = useState<Flow>('loading');
  const [activeTab, setActiveTab] = useState<NavTab>('home');

  useEffect(() => {
    void (async () => {
      const done = await onboardingStorage.isCompleted();
      setFlow(done ? 'app' : 'onboarding');
    })();
  }, []);

  const completeOnboardingAndGo = async (next: Flow) => {
    await onboardingStorage.setCompleted(true);
    setFlow(next);
  };

  return (
    <SafeAreaProvider>
      <AccessibilityProvider>
        {flow === 'loading' && (
          <View style={styles.loader}>
            <ActivityIndicator size="large" color="#126E79" />
          </View>
        )}

        {flow === 'onboarding' && (
          <OnboardingScreen
            onGetStarted={() => void completeOnboardingAndGo('app')}
            onLogin={() => void completeOnboardingAndGo('login')}
            onRegister={() => void completeOnboardingAndGo('register')}
          />
        )}

        {(flow === 'login' || flow === 'register') && (
          <AuthScreen
            initialMode={flow}
            onSuccess={() => setFlow('app')}
            onBack={() => setFlow('onboarding')}
          />
        )}

        {flow === 'app' && (
          <NavigationShell activeTab={activeTab} onSelectTab={setActiveTab}>
            {activeTab === 'home' && <HomeScreen onNavigate={setActiveTab} />}
            {activeTab === 'capture' && <CaptureScreen />}
            {activeTab === 'search' && <SearchScreen />}
            {activeTab === 'settings' && <SettingsScreen />}
          </NavigationShell>
        )}

        <StatusBar style="auto" />
      </AccessibilityProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F4F8F9',
  },
});
