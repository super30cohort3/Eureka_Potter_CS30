import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  clearStoredToken,
  getStoredToken,
  setStoredToken,
  setUnauthorizedHandler,
} from '../services/api.js';
import { loginUser, registerUser } from '../services/authApi.js';
import { getMyProfile, updateMyProfile } from '../services/userApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getStoredToken());
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(() => Boolean(getStoredToken()));
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem('eureka_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const logout = useCallback(() => {
    clearStoredToken();
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearStoredToken();
      setToken(null);
      setUser(null);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem('eureka_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const refreshProfile = useCallback(async (signal) => {
    const profile = await getMyProfile(signal);
    setUser(profile);
    return profile;
  }, []);

  useEffect(() => {
    if (!token) {
      setInitializing(false);
      return;
    }

    const controller = new AbortController();
    let active = true;

    setInitializing(true);
    getMyProfile(controller.signal)
      .then((profile) => {
        if (active) setUser(profile);
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        // If token is invalid/expired, clear it; if server is simply offline, keep token
        if (err?.status === 401) {
          clearStoredToken();
          if (active) {
            setToken(null);
            setUser(null);
          }
        }
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  const login = useCallback(async ({ email, password }) => {
    const data = await loginUser({ email, password });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async ({ name, email, password, role }) => {
    const data = await registerUser({ name, email, password, role });
    setStoredToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const updateProfile = useCallback(async (changes) => {
    const updated = await updateMyProfile(changes);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token),
      initializing,
      theme,
      toggleTheme,
      login,
      register,
      logout,
      refreshProfile,
      updateProfile,
    }),
    [token, user, initializing, theme, toggleTheme, login, register, logout, refreshProfile, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
