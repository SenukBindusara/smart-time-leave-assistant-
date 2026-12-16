// Same idea as the backend helpers: dates are "YYYY-MM-DD" strings.
export const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(s: string, n: number) {
  const d = new Date(s + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

export function mondayOf(s: string) {
  const day = new Date(s + 'T00:00:00Z').getUTCDay(); // 0 = Sunday
  return addDays(s, day === 0 ? -6 : 1 - day);
}

export function today() {
  const d = new Date();
  return toIso(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
}

export function niceDay(s: string) {
  return new Date(s + 'T00:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}