import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationShell, NavTab } from './src/components/NavigationShell';
import { AccessibilityProvider } from './src/context/AccessibilityContext';
import { AuthScreen } from './src/screens/AuthScreen';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { DefinitionsScreen } from './src/screens/DefinitionsScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LecturesScreen } from './src/screens/LecturesScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { api } from './src/services/api';
import { User } from './src/types';
import { onboardingStorage } from './src/utils/onboardingStorage';
import { tokenStorage } from './src/utils/tokenStorage';

type Flow = 'loading' | 'onboarding' | 'login' | 'register' | 'app';

export default function App() {
  const [flow, setFlow] = useState<Flow>('loading');
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    void (async () => {
      const done = await onboardingStorage.isCompleted();
      const token = await tokenStorage.getToken();

      if (token) {
        try {
          const { user: currentUser } = await api.me();
          setUser(currentUser);
          setFlow('app');
          return;
        } catch {
          await tokenStorage.clearToken();
        }
      }

      setFlow(done ? 'app' : 'onboarding');
    })();
  }, []);

  const completeOnboardingAndGo = async (next: Flow) => {
    await onboardingStorage.setCompleted(true);
    setFlow(next);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // Clear local session even if server is unreachable
    }
    await tokenStorage.clearToken();
    setUser(null);
    setActiveTab('home');
    setFlow('login');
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
            onSuccess={(authenticatedUser) => {
              setUser(authenticatedUser);
              setFlow('app');
            }}
            onBack={() => setFlow('onboarding')}
          />
        )}

        {flow === 'app' && (
          <NavigationShell activeTab={activeTab} onSelectTab={setActiveTab}>
            {activeTab === 'home' && (
              <HomeScreen
                user={user}
                onNavigate={setActiveTab}
                onOpenAuth={() => setFlow('login')}
              />
            )}
            {activeTab === 'lectures' && <LecturesScreen />}
            {activeTab === 'capture' && <CaptureScreen />}
            {activeTab === 'definitions' && <DefinitionsScreen />}
            {activeTab === 'search' && <SearchScreen />}
            {activeTab === 'settings' && (
              <SettingsScreen
                user={user}
                onLogout={() => void handleLogout()}
                onOpenAuth={() => setFlow('login')}
              />
            )}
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
