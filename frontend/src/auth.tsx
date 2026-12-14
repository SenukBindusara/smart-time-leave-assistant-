import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getToken } from './api';
import { msalReady, signInWithMicrosoft } from './masi';

export interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string;
  login: () => Promise<void>;
  logout: () => void;
  hasRole: (role: string) => boolean;
}

// A "context" shares the signed-in user with every page without passing props.
const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // When the app opens:
  // 1. If Microsoft just sent the user back, swap Microsoft's ID token for our token.
  // 2. Otherwise, if we already have our token, ask the server who we are.
  useEffect(() => {
    async function start() {
      try {
        const result = await msalReady;
        if (result) {
          const res = await api.post<{ token: string; user: User }>('/auth/microsoft', {
            idToken: result.idToken,
          });
          localStorage.setItem('token', res.token);
          setUser(res.user);
        } else if (getToken()) {
          setUser(await api<User>('/me'));
        }
      } catch (e) {
        localStorage.removeItem('token');
        setError((e as Error).message); // shown on the login page (TIME-5 to TIME-8)
      } finally {
        setLoading(false);
      }
    }
    start();
  }, []);

  async function login() {
    setError('');
    await signInWithMicrosoft(); // leaves our page; Microsoft sends the user back
  }

  function logout() {
    localStorage.removeItem('token');
    setUser(null);
  }

  const hasRole = (role: string) => !!user?.roles.includes(role);

  return (
    <AuthContext.Provider value={{ user, loading, error, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);