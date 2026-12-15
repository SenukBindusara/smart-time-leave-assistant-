import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { api } from '../api';
import LoadingScreen from '../components/LoadingScreen';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setMessage('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Use at least 8 characters, including a letter and a number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ message: string }>('/auth/reset-password', {
        token,
        newPassword: password,
      });
      setMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset your password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitting) return <LoadingScreen message="Updating your password..." />;

  return (
    <main className="password-page">
      <section className="login-card">
        <Link className="password-brand" to="/login" aria-label="Back to sign in">
          <img src="/surge-logo.png" alt="Surge" />
        </Link>
        <div className="login-heading">
          <h2>Choose a new password</h2>
          <p>Use at least 8 characters, including a letter and a number.</p>
        </div>

        {!token ? (
          <>
            <p className="error login-error" role="alert">This reset link is missing its token.</p>
            <p className="password-back"><Link to="/forgot-password">Request a new reset link</Link></p>
          </>
        ) : message ? (
          <>
            <p className="reset-message" role="status">{message}</p>
            <p className="password-back"><Link to="/login">Back to sign in</Link></p>
          </>
        ) : (
          <form className="login-form" onSubmit={onSubmit}>
            <label>
              New password
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>
            {error && <p className="error login-error" role="alert">{error}</p>}
            <button type="submit" className="signin-button">Update password</button>
          </form>
        )}
      </section>
    </main>
  );
}
