import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from './api';

const AuthContext = createContext(null);
export const HOME_BY_ROLE = { member: '/me', manager: '/manage', admin: '/admin' };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [member, setMember] = useState(null);
  const [ready, setReady] = useState(!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); setMember(null); setReady(true); return; }
    try {
      const res = await api('/auth/me');
      setUser(res.data.user);
      setMember(res.data.member);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    refresh();
    const onLogout = () => { setUser(null); setMember(null); };
    window.addEventListener('kisti:logout', onLogout);
    return () => window.removeEventListener('kisti:logout', onLogout);
  }, [refresh]);

  // Any successful login or sign-up returns { token, user }.
  const startSession = async (data, remember = true) => {
    setToken(data.token, remember);
    setUser(data.user);
    await refresh();
    return data.user;
  };
  const login = async (phone, password, remember = true) => {
    const res = await api('/auth/login', { method: 'POST', body: { phone, password } });
    return startSession(res.data, remember);
  };
  const loginWithGoogle = async (credential, remember = true) => {
    const res = await api('/auth/google', { method: 'POST', body: { credential } });
    return startSession(res.data, remember);
  };
  const logout = () => { setToken(null); setUser(null); setMember(null); };

  return <AuthContext.Provider value={{ user, member, ready, login, loginWithGoogle, startSession, logout, refresh }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
