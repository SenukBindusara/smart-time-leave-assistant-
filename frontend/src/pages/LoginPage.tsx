import { useState } from 'react';
import { Navigate } from 'react-router';
import { useAuth } from '../auth';

export default function LoginPage() {
  const { user, loading, error, login } = useAuth();
  const [clickError, setClickError] = useState('');

  if (loading) return <p className="content">Signing you in…</p>;
  if (user) return <Navigate to="/dashboard" replace />;

  async function onClick() {
    setClickError('');
    try {
      await login();
    } catch (err) {
      setClickError((err as Error).message); // e.g. Microsoft's page could not open
    }
  }

  return (
    <div className="login">
      <div className="card">
        <h1>Sign in</h1>
        <p className="hint">Use your company Microsoft account.</p>
        {(error || clickError) && <p className="error">{error || clickError}</p>}
        <button className="primary" onClick={onClick}>
          Sign in with Microsoft
        </button>
      </div>
    </div>
  );
}