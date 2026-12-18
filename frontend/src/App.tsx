import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from './auth';
import LoadingScreen from './components/LoadingScreen';
import DashboardPage from './pages/DashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SettingsPage from './pages/SettingsPage';
import MyWeekPage from './pages/MyWeekPage';
import LeavePage from './pages/LeavePage';

function Layout() {
  const { user, logout, hasRole } = useAuth();
  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink className="sidebar-brand" to="/dashboard" aria-label="Surge home">
          <img src="/surge-logo.png" alt="Surge" />
          <span>TIME &amp; LEAVE</span>
        </NavLink>
        <span className="sidebar-section-label">MY WORK</span>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {hasRole('employee') && (
            <>
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/my-week">
                Timesheet
                <span className="nav-indicator" aria-hidden="true" />
              </NavLink>
            </>
          )}
          {hasRole('employee') && <NavLink to="/leave">Leave</NavLink>}
          <span className="sidebar-link-disabled" aria-disabled="true">Team calendar</span>
          <span className="sidebar-link-disabled" aria-disabled="true">My reports</span>
          <span className="sidebar-link-disabled" aria-disabled="true">Notifications</span>
        </nav>
        <div className="sidebar-bottom">
          {hasRole('employee') && <NavLink to="/settings">Settings</NavLink>}
          <div className="sidebar-user">
            <span className="sidebar-avatar">
              {user?.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase() ?? 'U'}
            </span>
            <span className="sidebar-user-details">
              <strong>{user?.name}</strong>
              <small>{user?.roles.join(', ')}</small>
            </span>
            <button className="sidebar-logout" onClick={logout} aria-label="Sign out" title="Sign out">
              ↪
            </button>
          </div>
        </div>
      </aside>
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
              path="/leave"
              element={
                <RequireAuth role="employee">
                  <LeavePage />
                </RequireAuth>
              }
            />
            <Route
              path="/settings"
              element={
                <RequireAuth role="employee">
                  <SettingsPage />
                </RequireAuth>
              }
            />
            <Route path="/my-week" element={<MyWeekPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
