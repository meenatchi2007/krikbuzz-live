import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('krikbuzz_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [stats, setStats] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem('krikbuzz_token'));
  const [loading, setLoading] = useState(true);

  const persistAuth = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('krikbuzz_token', newToken);
    localStorage.setItem('krikbuzz_user', JSON.stringify(newUser));
  };

  const clearAuth = useCallback(() => {
    setToken(null);
    setUser(null);
    setStats(null);
    localStorage.removeItem('krikbuzz_token');
    localStorage.removeItem('krikbuzz_user');
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!localStorage.getItem('krikbuzz_token')) {
      setLoading(false);
      return null;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      setStats(data.stats);
      localStorage.setItem('krikbuzz_user', JSON.stringify(data.user));
      return data;
    } catch (err) {
      if (err.response?.status === 401) {
        clearAuth();
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [clearAuth]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const login = async (email, password) => {
    const data = await authApi.login({ email, password });
    persistAuth(data.token, data.user);
    refreshProfile();
    return data;
  };

  const signup = async (name, email, password) => {
    // Only creates the account — does NOT log the user in.
    const data = await authApi.signup({ name, email, password });
    return data;
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // stateless logout fallback
    }
    clearAuth();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        stats,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        login,
        signup,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
