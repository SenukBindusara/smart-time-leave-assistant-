import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { api } from '../api';
import { addDays, mondayOf, niceDay, today } from '../dates';

interface Entry {
  id: string;
  workDate: string;
  hours: number;
  source: string;
  status: string;
  confidence: string | null;
  note: string | null;
  projectId: string | null;
  projectCode: string | null;
  projectName: string | null;
}

interface Week {
  id: string;
  weekStart: string;
  status: string;
  managerComment: string | null;
  entries: Entry[];
}

interface Project {
  id: string;
  code: string;
  name: string;
}

interface EntryRow {
  key: string;
  title: string;
  project: string;
  source: string;
  entries: Entry[];
}

const WORKDAYS = 5;

function fetchWeek(weekStart: string) {
  return api<Week>(`/timesheets?week=${weekStart}`);
}

function formatHours(hours: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(hours);
}

function formatWeekRange(start: string, end: string) {
  const date = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
  const startDay = date(start, { day: 'numeric' });
  const endDay = date(end, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${startDay}–${endDay}`;
}

function groupEntries(entries: Entry[]): EntryRow[] {
  const rows = new Map<string, EntryRow>();
  for (const entry of entries) {
    const project = entry.source === 'leave'
      ? 'Leave'
      : entry.projectCode
        ? `${entry.projectCode}${entry.projectName ? ` · ${entry.projectName}` : ''}`
        : 'No project';
    const title = entry.note?.trim() || entry.projectName || 'Time entry';
    const key = entry.source === 'leave'
      ? `leave:${entry.id}`
      : `${entry.projectId ?? 'no-project'}:${title.toLocaleLowerCase()}`;
    const row = rows.get(key);
    if (row) {
      row.entries.push(entry);
    } else {
      rows.set(key, {
        key,
        title: entry.source === 'leave' ? entry.note?.trim() || 'Approved leave' : title,
        project,
        source: entry.source,
        entries: [entry],
      });
    }
  }
  return Array.from(rows.values());
}

export default function MyWeekPage() {
  const [weekStart, setWeekStart] = useState(mondayOf(today()));
  const [week, setWeek] = useState<Week | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
  const [date, setDate] = useState(weekStart);
  const [hours, setHours] = useState('1');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const days = useMemo(
    () => Array.from({ length: WORKDAYS }, (_, index) => addDays(weekStart, index)),
    [weekStart],
  );
  const editable = week !== null && ['draft', 'returned'].includes(week.status);
  const rows = useMemo(() => groupEntries(week?.entries ?? []), [week]);
  const suggestions = (week?.entries ?? []).filter((entry) => entry.status === 'suggested');
  const total = week?.entries.reduce((sum, entry) => sum + entry.hours, 0) ?? 0;
  const dayTotals = days.map((day) => ({
    day,
    total: week?.entries
      .filter((entry) => entry.workDate === day)
      .reduce((sum, entry) => sum + entry.hours, 0) ?? 0,
  }));
  const underTarget = dayTotals.filter(({ total: dayTotal }) => dayTotal > 0 && dayTotal < 8);
  const leaveDays = dayTotals.filter(({ day }) =>
    week?.entries.some((entry) => entry.workDate === day && entry.source === 'leave'),
  );

  async function load() {
    try {
      setWeek(await fetchWeek(weekStart));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }

  useEffect(() => {
    let active = true;
    fetchWeek(weekStart)
      .then((loadedWeek) => {
        if (!active) return;
        setWeek(loadedWeek);
        setError('');
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [weekStart]);

  useEffect(() => {
    api<Project[]>('/projects')
      .then((availableProjects) => {
        setProjects(availableProjects);
        if (availableProjects[0]) setProjectId(availableProjects[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  async function run(action: () => Promise<unknown>) {
    setError('');
    setBusy(true);
    try {
      await action();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function addEntry(event: FormEvent) {
    event.preventDefault();
    if (!week || !projectId) return;
    void run(() =>
      api.post(`/timesheets/${week.id}/entries`, {
        projectId,
        workDate: date,
        hours: Number(hours),
        ...(note.trim() ? { note: note.trim() } : {}),
      }).then(() => setNote('')),
    );
  }

  function changeWeek(nextWeekStart: string) {
    setError('');
    setLoading(true);
    setWeekStart(nextWeekStart);
    setDate(nextWeekStart);
  }

  const currentWeek = mondayOf(today());

  return (
    <div className="timesheet-page">
      <header className="timesheet-header">
        <div>
          <h1>Timesheet</h1>
          <div className="week-controls">
            <button
              className="week-arrow"
              onClick={() => changeWeek(addDays(weekStart, -7))}
              aria-label="Previous week"
            >
              ‹
            </button>
            <strong>{formatWeekRange(weekStart, addDays(weekStart, WORKDAYS - 1))}</strong>
            <button
              className="week-arrow"
              onClick={() => changeWeek(addDays(weekStart, 7))}
              aria-label="Next week"
            >
              ›
            </button>
            <button className="this-week-button" onClick={() => changeWeek(currentWeek)}>
              This week
            </button>
          </div>
        </div>
        <div className="timesheet-stages" aria-label={`Timesheet status: ${week?.status ?? 'loading'}`}>
          {['draft', 'submitted', 'approved', 'locked'].map((status) => (
            <span
              key={status}
              className={`stage-pill${week?.status === status ? ' current' : ''}`}
            >
              {status}
            </span>
          ))}
          {week?.status === 'returned' && <span className="stage-pill current returned">Returned</span>}
        </div>
      </header>

      {error && <p className="error timesheet-error" role="alert">{error}</p>}

      {week?.status === 'returned' && week.managerComment && (
        <section className="timesheet-notice returned-notice">
          <span className="notice-tag">Returned</span>
          <strong>Needs a fix.</strong>
          <span>{week.managerComment}</span>
        </section>
      )}

      {leaveDays.length > 0 && (
        <section className="timesheet-notice leave-notice">
          <span className="notice-tag">Leave</span>
          <span>
            Leave is recorded for {leaveDays.map(({ day }) => niceDay(day)).join(', ')}.
            Leave entries are locked here.
          </span>
        </section>
      )}

      <div className="timesheet-columns">
        <section className="timesheet-card" aria-label="Weekly time entries">
          {loading ? (
            <p className="timesheet-empty">Loading this week…</p>
          ) : (
            <>
              <div className="timesheet-table-scroll">
                <table className="timesheet-table">
                  <thead>
                    <tr>
                      <th className="task-heading">PROJECT · TASK</th>
                      {days.map((day, index) => (
                        <th key={day} className={day === today() ? 'today-column' : ''}>
                          <span>{['MON', 'TUE', 'WED', 'THU', 'FRI'][index]}</span>
                          <strong>{new Date(`${day}T00:00:00Z`).getUTCDate()}</strong>
                        </th>
                      ))}
                      <th className="total-heading">TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const rowTotal = row.entries.reduce((sum, entry) => sum + entry.hours, 0);
                      return (
                        <tr key={row.key} className={row.source === 'leave' ? 'leave-row' : ''}>
                          <td className="task-cell">
                            <span className={`task-dot ${row.source}`} />
                            <span>
                              <strong>{row.title}</strong>
                              <small>{row.project}</small>
                            </span>
                          </td>
                          {days.map((day) => {
                            const dayEntries = row.entries.filter((entry) => entry.workDate === day);
                            return (
                              <td key={day} className="hours-cell">
                                {dayEntries.length > 0 ? dayEntries.map((entry) => (
                                  <span
                                    className={`hours-value${entry.status === 'suggested' ? ' suggested-hours' : ''}${row.source === 'leave' ? ' leave-hours' : ''}`}
                                    key={entry.id}
                                  >
                                    {formatHours(entry.hours)}
                                    {editable && row.source !== 'leave' && (
                                      <button
                                        className="entry-remove"
                                        onClick={() => void run(() => api.del(`/time-entries/${entry.id}`))}
                                        aria-label={`Remove ${entry.hours} hours on ${niceDay(day)}`}
                                        disabled={busy}
                                      >
                                        ×
                                      </button>
                                    )}
                                  </span>
                                )) : <span className="empty-hours">–</span>}
                              </td>
                            );
                          })}
                          <td className="row-total">{formatHours(rowTotal)}h</td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={WORKDAYS + 2} className="no-entries">
                          No time entered yet. Add a row below to get started.
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="daily-total-row">
                      <th>Daily total <span>/ 8h</span></th>
                      {dayTotals.map(({ day, total: dayTotal }) => (
                        <td key={day} className={dayTotal > 0 && dayTotal < 8 ? 'under-target' : ''}>
                          {dayTotal > 0 ? `${formatHours(dayTotal)}h` : '–'}
                        </td>
                      ))}
                      <td className="row-total">{formatHours(total)}h / 40h</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {editable && (
                <form className="timesheet-add-form" onSubmit={addEntry}>
                  <strong>Add a row</strong>
                  <select
                    aria-label="Project"
                    value={projectId}
                    onChange={(event) => setProjectId(event.target.value)}
                    required
                  >
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.code} · {project.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Task"
                    placeholder="Task (optional)"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={500}
                  />
                  <select aria-label="Day" value={date} onChange={(event) => setDate(event.target.value)}>
                    {days.map((day) => <option key={day} value={day}>{niceDay(day)}</option>)}
                  </select>
                  <input
                    aria-label="Hours"
                    type="number"
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={hours}
                    onChange={(event) => setHours(event.target.value)}
                    required
                  />
                  <button type="submit" disabled={!projects.length || busy}>+ Add</button>
                </form>
              )}

              <footer className="timesheet-footer">
                <span>{editable ? 'Drafts save automatically as you edit.' : `This week is ${week?.status}.`}</span>
                {editable && (
                  <button
                    className="primary submit-week-button"
                    onClick={() => week && void run(() => api.post(`/timesheets/${week.id}/submit`))}
                    disabled={busy || !week.entries.length}
                  >
                    Review &amp; submit
                  </button>
                )}
              </footer>
            </>
          )}
        </section>

        <aside className="timesheet-aside">
          <section className="suggestions-card">
            <h2>Suggestions to review</h2>
            <p>Review suggested time before it is included in your timesheet.</p>
            {suggestions.length === 0 ? (
              <div className="suggestions-empty">You’re all caught up.</div>
            ) : (
              <div className="suggestion-list">
                {suggestions.map((entry) => (
                  <article className="suggestion-item" key={entry.id}>
                    <div className="suggestion-meta">
                      {niceDay(entry.workDate)} · from {entry.source}
                      <strong>{formatHours(entry.hours)}h</strong>
                    </div>
                    <h3>{entry.note?.trim() || entry.projectName || 'Suggested time entry'}</h3>
                    <p>Into {entry.projectCode ?? 'No project'}{entry.confidence ? ` · ${entry.confidence} confidence` : ''}</p>
                    <div className="suggestion-actions">
                      <button
                        onClick={() => void run(() => api.del(`/time-entries/${entry.id}`))}
                        disabled={busy || !editable}
                      >
                        Ignore
                      </button>
                      <button
                        onClick={() => void run(() => api.patch(`/time-entries/${entry.id}`, { status: 'confirmed' }))}
                        disabled={busy || !editable}
                      >
                        Accept
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            <span className="suggestions-help">Suggestions come from connected activity and need your approval.</span>
          </section>

          <section className="checks-card">
            <h2>Checks</h2>
            {underTarget.length > 0 ? (
              <p>
                <span className="check-icon">!</span>
                Under 8h on {underTarget.map(({ day }) => niceDay(day)).join(', ')}. You can still submit.
              </p>
            ) : (
              <p><span className="check-icon">✓</span>No daily hour checks to review.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
