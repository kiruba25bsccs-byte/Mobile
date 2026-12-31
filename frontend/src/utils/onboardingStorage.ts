import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = 'lecturelens_onboarding_completed';

export const onboardingStorage = {
  async isCompleted(): Promise<boolean> {
    try {
      const value = await AsyncStorage.getItem(ONBOARDING_KEY);
      return value === 'true';
    } catch {
      return false;
    }
  },

  async setCompleted(completed: boolean = true): Promise<void> {
    await AsyncStorage.setItem(ONBOARDING_KEY, completed ? 'true' : 'false');
  },
};
