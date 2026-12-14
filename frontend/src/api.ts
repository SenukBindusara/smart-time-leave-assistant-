// One place that talks to the backend.
// Every call adds the login token and turns errors into readable messages.

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export function getToken() {
  return localStorage.getItem('token');
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  if (res.status === 401 && !path.startsWith('/auth/')) {
    // Token missing or expired: go back to the login page
    // (not for the sign-in calls themselves: there we show the error)
    localStorage.removeItem('token');
    window.location.href = '/login';
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.message;
    throw new Error(Array.isArray(msg) ? msg.join(', ') : msg ?? `Error ${res.status}`);
  }
  return data as T;
}

// Small helpers so pages read nicely: api.post('/x', body)
api.post = <T = any>(path: string, body?: unknown) =>
  api<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
api.patch = <T = any>(path: string, body: unknown) =>
  api<T>(path, { method: 'PATCH', body: JSON.stringify(body) });
api.del = <T = any>(path: string) => api<T>(path, { method: 'DELETE' });