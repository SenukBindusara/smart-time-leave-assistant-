import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useAuth } from '../auth';
import LoadingScreen from '../components/LoadingScreen';

// From frontend/.env. If it is empty, the Google button is simply hidden.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

export default function LoginPage() {
  const { user, loading, login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;
  if (loading || signingIn) {
    return <LoadingScreen message={loading ? 'Checking your session...' : 'Signing you in...'} />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault(); // stop the browser from reloading the page
    setError('');
    setSigningIn(true);
    try {
      await login(email, password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSigningIn(false);
    }
  }

  // Google calls this after the user picks their account
  async function onGoogle(credential?: string) {
    setError('');
    if (!credential) return setError('Google sign-in failed, try again');
    setSigningIn(true);
    try {
      await loginWithGoogle(credential);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <div className="login-page">
      <aside className="login-story">
        <img className="brand" src="/surge-logo.png" alt="Surge" />
        <div className="story-ring" aria-hidden="true" />

        <div className="story-content">
          <p className="story-kicker">Smart Time &amp; Leave Assistant</p>
          <h1>Your week,<br />already filled in.</h1>
          <p className="story-copy">
            Timesheets suggested from your calendar and tickets. Leave<br className="desktop-break" />
            requested in plain words. Nothing is submitted until you confirm.
          </p>

          <div className="story-cards">
            <div className="story-card">
              <div className="day-row">
                <span className="demo-label">Fri</span>
                <strong>Off next Friday afternoon</strong>
              </div>
              <div className="leave-details">
                <span><small>TYPE</small>Annual leave</span>
                <span><small>WHEN</small>Fri PM · 0.5 day</span>
                <span><small>BALANCE AFTER</small><b>8.5 days</b></span>
              </div>
            </div>
          </div>
        </div>

        <footer>© 2026 Surge · Privacy · Help</footer>
      </aside>

      <main className="login-panel">
        <section className="login-card">
          <div className="login-heading">
            <h2>Welcome back</h2>
            <p>Sign in to log time and manage your leave.</p>
          </div>

          {GOOGLE_CLIENT_ID && (
            <GoogleOAuthProvider
              clientId={GOOGLE_CLIENT_ID}
              locale="en"
              onScriptLoadSuccess={() => setGoogleReady(true)}
            >
              <div className={`google-login${googleReady ? ' google-ready' : ''}`}>
                <GoogleLogin
                  onSuccess={(res) => onGoogle(res.credential)}
                  onError={() => setError('Google sign-in failed, try again')}
                  width="360"
                  theme="filled_black"
                  shape="pill"
                  text="signin_with"
                  size="large"
                  logo_alignment="left"
                />
                {googleReady && (
                  <span className="google-brand-mark" aria-hidden="true">
                    <span>G</span>
                  </span>
                )}
              </div>
            </GoogleOAuthProvider>
          )}

          <div className="divider"><span>or sign in with email</span></div>

          <form className="login-form" onSubmit={onSubmit}>
            <label>
              Work email
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                placeholder="name@company.com"
                required
              />
            </label>
            <label>
              <span className="password-label">
                Password
                <Link to="/forgot-password" className="forgot-link">Forgot password?</Link>
              </span>
              <span className="password-field">
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((shown) => !shown)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </span>
            </label>

            <label className="remember-label">
              <input type="checkbox" />
              <span>Keep me signed in for 30 days</span>
            </label>

            {error && <p className="error login-error">{error}</p>}

            <button type="submit" className="signin-button">
              Sign in <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="security-note">
            <span aria-hidden="true">●</span>
            You choose which tools to connect. Managers see only your confirmed hours.
          </p>
          <p className="invite-note">New here? <button type="button">Ask your HR admin for an invite</button></p>
        </section>
      </main>
    </div>
  );
}