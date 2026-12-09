import React, { createContext, useContext, useState, useEffect } from 'react';
import { DEMO_CREDENTIALS } from '../config/demoAccounts';
import { isSupportedRole } from '../config/roles';
import { authenticate, readSession, persistSession, profileChanges, STORAGE_KEY } from './authSession';

const AuthContext = createContext(null);
const getStorage = () => { try { return window.localStorage; } catch { return null; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readSession(getStorage()));

  useEffect(() => { persistSession(getStorage(), user); }, [user]);
  useEffect(() => {
    const syncSession = (event) => {
      if (event.storageArea === getStorage() && (event.key === STORAGE_KEY || event.key === null)) {
        setUser(readSession(getStorage()));
      }
    };
    window.addEventListener('storage', syncSession);
    return () => window.removeEventListener('storage', syncSession);
  }, []);

  const login = (credentials) => {
    const authenticated = authenticate(credentials);
    if (!authenticated) return { ok: false, error: 'Invalid credentials for the selected role.' };
    setUser(authenticated);
    persistSession(getStorage(), authenticated);
    return { ok: true, user: authenticated };
  };
  const logout = () => {
    setUser(null);
    persistSession(getStorage(), null);
  };
  const updateUser = (data) => {
    setUser((previous) => previous ? { ...previous, ...profileChanges(data) } : null);
  };
  // Compatibility helper for demo consumers; uses the same credential validation path.
  const demoLogin = (role) => isSupportedRole(role)
    ? login({ role, email: DEMO_CREDENTIALS[role].email, password: DEMO_CREDENTIALS[role].pass })
    : { ok: false, error: 'Unsupported role.' };

  return <AuthContext.Provider value={{ user, login, logout, updateUser, demoLogin,
    isLoggedIn: !!user }}>{children}</AuthContext.Provider>;
}

// oxlint-disable-next-line react/only-export-components -- Existing Context API contract.
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
export default AuthContext;
