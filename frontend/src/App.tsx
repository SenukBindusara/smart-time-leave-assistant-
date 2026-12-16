import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from './auth';
import LoadingScreen from './components/LoadingScreen';
import DashboardPage from './pages/DashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SettingsPage from './pages/SettingsPage';

// Left menu. Each item lists the roles that may see it.
// Every new feature adds one line here.
const MENU = [
  { to: '/dashboard', label: 'Dashboard', roles: ['employee'] },
  { to: '/settings', label: 'Settings', roles: ['employee'] }, // Feature 3
];

// The frame around every page: top bar + left menu + the page itself (<Outlet />)
function Layout() {
  const { user, logout, hasRole } = useAuth();
  return (
    <div className="layout">
      <header className="topbar">
        <strong>Time &amp; Leave Assistant</strong>
        <span>
          {user?.name} ({user?.roles.join(', ')})
          <button className="link" onClick={logout}>
            Sign out
          </button>
        </span>
      </header>
      <nav className="sidebar">
        {MENU.filter((m) => m.roles.some(hasRole)).map((m) => (
          <NavLink key={m.to} to={m.to}>
            {m.label}
          </NavLink>
        ))}
      </nav>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}

// Sends you to /login if you are not signed in, or away if you lack the role
function RequireAuth({ children, role }: { children: ReactNode; role?: string }) {
  const { user, loading, hasRole } = useAuth();
  if (loading) return <LoadingScreen message="Checking your session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && !hasRole(role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Pages anyone can open (no login needed) */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Pages that need a login: they appear inside the Layout */}
          <Route
            element={
              <RequireAuth>
                <Layout />
              </RequireAuth>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route
              path="/settings"
              element={
                <RequireAuth role="employee">
                  <SettingsPage />
                </RequireAuth>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
