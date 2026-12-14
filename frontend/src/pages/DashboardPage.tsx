import { useAuth } from '../auth';

// First version (Feature 1): proves the login worked.
// Feature 7 replaces it with the full dashboard (TIME-21, 23, 24).
export default function DashboardPage() {
  const { user } = useAuth();
  return (
    <div>
      <h1>Welcome, {user?.name}</h1>
      <p>You are signed in as {user?.email}.</p>
    </div>
  );
}