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
    <main className="password-page">
      <section className="login-card">
        <Link className="password-brand" to="/login" aria-label="Back to sign in">
          <img src="/surge-logo.png" alt="Surge" />
        </Link>
        <div className="login-heading">
          <h2>Forgot password?</h2>
          <p>Enter your work email and we’ll send you a link to reset your password.</p>
        </div>
        <form className="login-form" onSubmit={onSubmit}>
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
          {error && <p className="error login-error" role="alert">{error}</p>}
          {message && <p className="reset-message" role="status">{message}</p>}
          <button type="submit" className="signin-button">Send reset link</button>
        </form>
        <p className="password-back"><Link to="/login">Back to sign in</Link></p>
      </section>
    </main>
  );
}
