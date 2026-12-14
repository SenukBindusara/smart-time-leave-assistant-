import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, getToken } from './api';

export interface User {
  id: string;
  email: string;
  name: string;
  roles: string[];
}

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => void;
  hasRole: (role: string) => boolean;
}

// A "context" shares the signed-in user with every page without passing props.
const AuthContext = createContext<AuthState>(null!);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // When the app opens: if we already have a token, ask the server who we are.
  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }
    api<User>('/me')
      .then(setUser)
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
    localStorage.setItem('token', res.token);
    setUser(res.user);
  }

  // Send Google's token to OUR server, which answers with OUR token
  async function loginWithGoogle(credential: string) {
    const res = await api.post<{ token: string; user: User }>('/auth/google', { credential });
    localStorage.setItem('token', res.token);
    setUser(res.user);
  }

  function logout() {
    localStorage.removeItem('token');
    setUser(null);
  }

  const hasRole = (role: string) => !!user?.roles.includes(role);

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithGoogle, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);