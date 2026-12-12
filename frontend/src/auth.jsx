import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, post, token } from './api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const homeFor = (user) => ({ student: '/dashboard', admin: '/admin', teacher: '/admin/exams' })[user.role];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(token.get() ? 'loading' : 'ready'); // loading | ready | offline | left

  // After a page refresh the user is loaded again from the saved token.
  const restore = useCallback(async () => {
    if (!token.get()) return;
    setStatus('loading');
    try {
      setUser((await api('/auth/me')).data.user);
      setStatus('ready');
    } catch (err) {
      setStatus(err.status === 401 ? 'ready' : 'offline');
    }
  }, []);
  useEffect(() => { restore(); }, [restore]);

  useEffect(() => {
    const end = () => setUser(null);
    window.addEventListener('session-ended', end);
    return () => window.removeEventListener('session-ended', end);
  }, []);

  const login = useCallback(async (rollNumber, password, door) => {
    const { data } = await post('/auth/login', { rollNumber, password });
    // Students and staff have separate log in pages.
    if (data.user.role === 'student' && door !== 'student') throw new Error('This is a student account. Use the student log in below.');
    if (data.user.role !== 'student' && door === 'student') throw new Error('This account is not a student account. Use the admin log in below.');
    token.set(data.token);
    setUser(data.user);
    setStatus('ready');
    return data.user;
  }, []);

  const logout = useCallback(() => {
    post('/auth/logout').catch(() => {});
    token.clear();
    setUser(null);
    setStatus('left');
  }, []);

  const value = useMemo(() => ({ user, status, restore, login, logout }), [user, status, restore, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
