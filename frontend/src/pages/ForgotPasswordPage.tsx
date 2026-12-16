import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import LoadingScreen from '../components/LoadingScreen';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await api.post<{ message: string }>('/auth/forgot-password', { email });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send a reset link. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitting) return <LoadingScreen message="Sending your reset link..." />;

  return (
    <main className="password-page forgot-password-page">
      <header className="forgot-password-header">
        <Link className="forgot-password-logo" to="/login" aria-label="Surge home">
          <img src="/surge-logo.png" alt="Surge" />
          <span>TIME &amp; LEAVE</span>
        </Link>
        <Link className="forgot-password-back" to="/login">Back to sign in</Link>
      </header>

      <section className="forgot-password-card">
        <div className="forgot-password-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <rect x="5" y="10" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
            <path d="M8 10V7a4 4 0 1 1 8 0v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>

        <div className="forgot-password-heading">
          <h1>Forgot your password?</h1>
          <p>Enter your work email and we’ll send you a link to set a new one. The link works for 30 minutes.</p>
        </div>

        <form className="forgot-password-form" onSubmit={onSubmit}>
          <label>
            Work email
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              placeholder="name@company.com"
              autoComplete="email"
              required
            />
          </label>
          {error && <p className="error forgot-password-error" role="alert">{error}</p>}
          {message && <p className="reset-message" role="status">{message}</p>}
          <button type="submit" className="signin-button forgot-password-submit">Send reset link</button>
        </form>

        <p className="forgot-password-help">
          Signing in with Microsoft? Your password is managed by your company. <span>Contact IT</span>
        </p>
      </section>
    </main>
  );
}
