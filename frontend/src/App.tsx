import { useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes } from 'react-router';
import { AuthProvider, useAuth } from './auth';
import { api } from './api';
import LoadingScreen from './components/LoadingScreen';
import DashboardPage from './pages/DashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import SettingsPage from './pages/SettingsPage';
import MyWeekPage from './pages/MyWeekPage';
import LeavePage from './pages/LeavePage';
import ApprovalsPage from './pages/ApporovalPage';

function ManagerNavigation() {
  const [approvalCount, setApprovalCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    api<{ timesheets: unknown[]; leave: unknown[] }>('/approvals')
      .then(({ timesheets, leave }) => {
        if (active) setApprovalCount(timesheets.length + leave.length);
      })
      .catch((error: Error) => {
        if (active) console.error('Could not load the pending approval count.', error);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <span className="sidebar-section-label">MANAGE</span>
      <nav className="sidebar-nav" aria-label="Manager navigation">
        <span className="sidebar-link-disabled" aria-disabled="true">Team dashboard</span>
        <NavLink to="/approvals">
          Approvals
          {approvalCount !== null && approvalCount > 0 && (
            <span className="sidebar-count" aria-label={`${approvalCount} pending approvals`}>
              {approvalCount}
            </span>
          )}
        </NavLink>
        <span className="sidebar-link-disabled" aria-disabled="true">Team capacity</span>
        <span className="sidebar-link-disabled" aria-disabled="true">Team calendar</span>
        <span className="sidebar-link-disabled" aria-disabled="true">Delegation</span>
      </nav>
    </>
  );
}

function Layout() {
  const { user, logout, hasRole } = useAuth();
  return (
    <div className="layout">
      <aside className="sidebar">
        <NavLink className="sidebar-brand" to="/dashboard" aria-label="Surge home">
          <img src="/surge-logo.png" alt="Surge" />
          <span>TIME &amp; LEAVE</span>
        </NavLink>
        {hasRole('manager') && <ManagerNavigation />}
        {hasRole('employee') && (
          <>
            <span className="sidebar-section-label">MY WORK</span>
            <nav className="sidebar-nav" aria-label="My work navigation">
              <NavLink to="/dashboard">Dashboard</NavLink>
              <NavLink to="/my-week">
                Timesheet
                <span className="nav-indicator" aria-hidden="true" />
              </NavLink>
              <NavLink to="/leave">Leave</NavLink>
            </nav>
          </>
        )}
        {!hasRole('manager') && (
          <nav className="sidebar-nav" aria-label="Other navigation">
          <span className="sidebar-link-disabled" aria-disabled="true">Team calendar</span>
          <span className="sidebar-link-disabled" aria-disabled="true">My reports</span>
          <span className="sidebar-link-disabled" aria-disabled="true">Notifications</span>
          </nav>
        )}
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
            <Route
              path="/approvals"
              element={
                <RequireAuth role="manager">
                  <ApprovalsPage />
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
