// Small date helpers. All dates are plain strings like "2026-12-07"
// so time zones can never shift a day by accident.

export function toDate(s: string): Date {
  return new Date(s + 'T00:00:00Z');
}

export function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(s: string, n: number): string {
  const d = toDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

// 1 = Monday ... 7 = Sunday
export function dayOfWeek(s: string): number {
  const js = toDate(s).getUTCDay(); // 0 = Sunday
  return js === 0 ? 7 : js;
}

// The Monday of the week that contains the date
export function mondayOf(s: string): string {
  return addDays(s, 1 - dayOfWeek(s));
}

// Every date from start to end, both included
export function datesBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}