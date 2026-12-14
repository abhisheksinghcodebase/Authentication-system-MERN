import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  getProfile,
  refreshSession,
  logoutUser,
  setAccessToken,
  clearAccessToken,
  setUnauthorizedHandler,
} from '../api/authApi';

const SESSION_HINT_KEY = 'auth_session_hint';

const hasSessionHint = () => {
  try {
    return window.localStorage?.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return false;
  }
};

const setSessionHint = (enabled) => {
  try {
    if (enabled) {
      window.localStorage?.setItem(SESSION_HINT_KEY, '1');
    } else {
      window.localStorage?.removeItem(SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
};

// ── Context ───────────────────────────────────────────────────────────────────
const AuthContext = createContext(null);

// ── Provider ──────────────────────────────────────────────────────────────────
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(() => hasSessionHint());

  const clearLocalSession = useCallback(() => {
    clearAccessToken();
    setSessionHint(false);
    try {
      window.localStorage?.removeItem('token');
    } catch {
      // Ignore storage errors in restricted environments
    }
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearLocalSession);
    return () => setUnauthorizedHandler(null);
  }, [clearLocalSession]);

  /**
   * Restore session on mount using the HTTP-only refresh cookie,
   * only when a non-sensitive session hint indicates a prior login.
   */
  const restoreSession = useCallback(async () => {
    if (!hasSessionHint()) {
      setLoading(false);
      return;
    }

    try {
      const data = await refreshSession();
      if (data?.token) {
        setAccessToken(data.token);
        setToken(data.token);
        if (data.user) {
          setUser(data.user);
        } else {
          const profile = await getProfile();
          setUser(profile.user);
        }
      } else {
        clearLocalSession();
      }
    } catch {
      clearLocalSession();
    } finally {
      setLoading(false);
    }
  }, [clearLocalSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  /** Called after successful login, register, Google sign-in, or password reset */
  const saveSession = useCallback(async (newToken, userData) => {
    setAccessToken(newToken);
    setSessionHint(true);
    setToken(newToken);
    if (userData) {
      setUser(userData);
    } else {
      try {
        const profile = await getProfile();
        setUser(profile.user);
      } catch {
        setUser(null);
      }
    }
  }, []);

  /** Refresh user data (e.g., after profile update) */
  const refreshUser = useCallback(async () => {
    try {
      const data = await getProfile();
      setUser(data.user);
    } catch (err) {
      console.error('Could not refresh user:', err.message);
    }
  }, []);

  /** Revoke server refresh cookie and clear in-memory session */
  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Even if network fails, clear client state
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  return (
    <AuthContext.Provider value={{ user, token, loading, saveSession, refreshUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

// ── Hook ──────────────────────────────────────────────────────────────────────
export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
};
