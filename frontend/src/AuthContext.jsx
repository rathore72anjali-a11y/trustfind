import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, initToken, setToken } from './api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [preferences, setPreferences] = useState(null);
  const [otpVerifiedRecently, setOtpVerifiedRecently] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    await initToken();
    if (!getToken()) {
      setUser(null);
      setPreferences(null);
      setOtpVerifiedRecently(false);
      setLoading(false);
      return;
    }
    try {
      const data = await api('/auth/me');
      setUser(data.user);
      setPreferences(data.preferences || null);
      setOtpVerifiedRecently(Boolean(data.otpVerifiedRecently));
    } catch {
      setToken(null);
      setUser(null);
      setPreferences(null);
      setOtpVerifiedRecently(false);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const value = useMemo(
    () => ({
      user,
      preferences,
      otpVerifiedRecently,
      loading,
      async login(email, password) {
        const data = await api('/auth/login', { method: 'POST', body: { email, password } });
        if (data.twoFactorRequired) return data;
        setToken(data.token);
        setUser(data.user);
        return data.user;
      },
      async verifyTwoFactor(challengeToken, code) {
        const data = await api('/auth/login/2fa', {
          method: 'POST',
          body: { challengeToken, code }
        });
        setToken(data.token);
        setUser(data.user);
        return data.user;
      },
      async register(payload) {
        const data = await api('/auth/register', { method: 'POST', body: payload });
        setToken(data.token);
        setUser(data.user);
        return data;
      },
      async logout({ remote = true } = {}) {
        if (remote) {
          try {
            await api('/auth/logout', { method: 'POST', body: {} });
          } catch {
            /* ignore — the local token is cleared either way */
          }
        }
        setToken(null);
        setUser(null);
        setPreferences(null);
        setOtpVerifiedRecently(false);
      },
      refresh
    }),
    [user, preferences, otpVerifiedRecently, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}