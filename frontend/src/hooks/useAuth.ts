import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api';
import { User } from '../types';
import { tokenStorage } from '../utils/tokenStorage';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const token = await tokenStorage.getToken();
      if (!token) {
        setUser(null);
        return;
      }
      const { user: currentUser } = await api.me();
      setUser(currentUser);
    } catch {
      await tokenStorage.clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const signOut = useCallback(async () => {
    await tokenStorage.clearToken();
    setUser(null);
  }, []);

  return { user, setUser, loading, refresh: loadSession, signOut };
}
