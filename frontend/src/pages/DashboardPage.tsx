import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api';
import { useAuth } from '../auth';
import { addDays, mondayOf, niceDay, today } from '../dates';

interface Entry {
  id: string;
  workDate: string;
  hours: number;
  source: string;
  status: string;
  projectCode: string | null;
  projectName: string | null;
  note: string | null;
}

interface Week {
  weekStart: string;
  status: string;
  entries: Entry[];
}

interface Balance {
  leaveTypeId: string;
  name: string;
  year: number;
  daysLeft: number;
}

interface LeaveRequest {
  id: string;
  typeName: string;
  startDate: string;
  endDate: string;
  partOfDay: string;
  days: number;
  status: string;
}

interface PublicHoliday {
  date: string;
  name: string;
}

export default function DashboardPage() {
  const { user, hasRole } = useAuth();
  const [week, setWeek] = useState<Week | null>(null);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [holidays, setHolidays] = useState<PublicHoliday[]>([]);
  const [waiting, setWaiting] = useState<{ timesheets: number; leave: number } | null>(null);
  const [assistantMessage, setAssistantMessage] = useState('');
  const [assistantReply, setAssistantReply] = useState('');

  useEffect(() => {
    api<Week>(`/timesheets?week=${mondayOf(today())}`).then(setWeek).catch(() => undefined);
    api<Balance[]>('/leave-balances/me')
      .then((items) => setBalances(items.filter((item) => item.year === new Date().getFullYear())))
      .catch(() => undefined);
    api<LeaveRequest[]>('/leave-requests/mine').then(setRequests).catch(() => undefined);
    api<PublicHoliday[]>('/public-holidays').then(setHolidays).catch(() => undefined);
    if (hasRole('manager')) {
      api<{ timesheets: unknown[]; leave: unknown[] }>('/approvals')
        .then((items) => setWaiting({ timesheets: items.timesheets.length, leave: items.leave.length }))
        .catch(() => undefined);
    }
  }, [hasRole]);

  const hours = week?.entries.reduce((sum, entry) => sum + entry.hours, 0) ?? 0;
  const weekStart = mondayOf(today());
  const days = Array.from({ length: 5 }, (_, index) => addDays(weekStart, index));
  const dayTotals = days.map((day) =>
    week?.entries
      .filter((entry) => entry.workDate === day)
      .reduce((sum, entry) => sum + entry.hours, 0) ?? 0,
  );
  const pendingLeave = requests.filter((request) => request.status === 'pending');
  const upcoming = holidays.filter((holiday) => holiday.date >= today()).slice(0, 3);
  const weekRange = `${niceDay(weekStart).replace(/^[A-Za-z]{3},? ?/, '')} - ${niceDay(addDays(weekStart, 4)).replace(/^[A-Za-z]{3},? ?/, '')}`;
  const greetingDate = new Date(`${today()}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const returned = week?.status === 'returned';
  const weekStatus = week?.status ?? 'draft';
  const annualBalance = balances.find((balance) => balance.name.toLowerCase().includes('annual'))?.daysLeft
    ?? balances[0]?.daysLeft
    ?? 0;

  function sendAssistant() {
    if (!assistantMessage.trim()) return;
    setAssistantReply('You are on track this week. Review your timesheet before Friday to keep it up to date.');
    setAssistantMessage('');
  }

  return (
    <div className="dashboard-page">
      <div className="dashboard-main">
        <div className="dashboard-heading">
          <div>
            <p>{greetingDate}</p>
            <h1>Good morning, {user?.name?.split(' ')[0] ?? 'there'}</h1>
          </div>
          <div className="dashboard-heading-actions">
            <button className="dashboard-icon-button" aria-label="Notifications" title="Notifications">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
                <circle cx="19" cy="5" r="2.5" />
              </svg>
            </button>
            <Link className="dashboard-request-button" to="/leave">Request leave</Link>
          </div>
        </div>

        {returned && (
          <div className="dashboard-returned">
            <span>Returned</span>
            <strong>Your timesheet for {weekRange} came back.</strong>
            <small>Review feedback and submit again.</small>
            <Link to="/my-week">Fix and resubmit</Link>
          </div>
        )}

        <div className="dashboard-assistant">
          <strong>Ask the assistant</strong>
          <input
            value={assistantMessage}
            onChange={(event) => setAssistantMessage(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && sendAssistant()}
            placeholder="e.g. 'off next Friday afternoon' or '2h on Atlas yesterday'"
            aria-label="Ask the assistant"
          />
          <button onClick={sendAssistant}>Send</button>
        </div>
        {assistantReply && <p className="dashboard-assistant-reply">{assistantReply}</p>}

        <section className="dashboard-stats" aria-label="Dashboard summary">
          <Link className="dashboard-stat" to="/my-week">
            <span>Hours this week</span>
            <strong>{hours}<small> / 40</small></strong>
            <em>{hours < 40 ? 'Overdue days left' : 'Weekly target reached'}</em>
          </Link>
          <Link className="dashboard-stat" to="/leave">
            <span>Annual leave left</span>
            <strong>{annualBalance}<small> days</small></strong>
            <em>{pendingLeave.length ? `${pendingLeave.length} pending approval${pendingLeave.length === 1 ? '' : 's'}` : 'No pending requests'}</em>
          </Link>
          <Link className="dashboard-stat" to="/my-week">
            <span>This week</span>
            <strong>{weekStatus[0].toUpperCase() + weekStatus.slice(1)}</strong>
            <em>{weekStatus === 'draft' ? 'Due Friday 5pm' : `Status: ${weekStatus}`}</em>
          </Link>
          <div className="dashboard-stat">
            <span>Returned to you</span>
            <strong>{returned ? 1 : 0}<small> {returned ? 'week' : 'weeks'}</small></strong>
            <em>{returned ? 'Review your feedback' : 'Nothing needs attention'}</em>
          </div>
        </section>

        <div className="dashboard-columns">
          <section className="dashboard-week-card">
            <div className="dashboard-card-heading">
              <div>
                <h2>This week so far</h2>
                <p>{weekRange} <span>• {Math.max(0, 5 - dayTotals.filter((value) => value >= 8).length)} suggestions waiting for you</span></p>
              </div>
              <Link to="/my-week">Open timesheet</Link>
            </div>
            <div className="dashboard-bars" aria-label="Hours worked by day">
              {days.map((day, index) => {
                const value = dayTotals[index];
                const height = value > 0 ? Math.min(82, Math.max(12, value * 8)) : 5;
                const leave = week?.entries.some((entry) => entry.workDate === day && entry.source === 'leave');
                return (
                  <div className="dashboard-bar-column" key={day}>
                    <div className={`dashboard-bar${leave ? ' leave' : ''}${value === 0 ? ' empty' : ''}`} style={{ height }}>
                      {value > 0 && <span>{value}</span>}
                    </div>
                    <strong>{new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}</strong>
                    <small>{leave ? '4h leave' : value ? `${value}h` : '-'}</small>
                  </div>
                );
              })}
            </div>
            <div className="dashboard-week-entries">
              {week?.entries.slice(0, 3).map((entry) => (
                <div className="dashboard-week-entry" key={entry.id}>
                  <div>
                    <strong>{new Date(`${entry.workDate}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}</strong>
                    <span>
                      <b>{entry.projectCode ? `${entry.projectCode} · ` : ''}{entry.projectName ?? 'Time entry'}</b>
                      <small>{entry.note ?? 'Project work'}</small>
                    </span>
                  </div>
                  <div>
                    {entry.status === 'suggested'
                      ? <span className="entry-status suggested">Suggested</span>
                      : <span className="entry-status">{entry.source === 'leave' ? 'Leave' : 'Medium'}</span>}
                    <strong>{entry.hours}h</strong>
                  </div>
                </div>
              ))}
              {!week?.entries.length && <p className="dashboard-no-entries">No time entries recorded this week.</p>}
            </div>
          </section>

          <aside className="dashboard-aside">
            <section className="dashboard-coming">
              <h2>Coming up</h2>
              {pendingLeave.slice(0, 2).map((request) => (
                <div className="dashboard-event leave-event" key={request.id}>
                  <div className="dashboard-event-date">
                    <strong>{new Date(`${request.startDate}T00:00:00Z`).getUTCDate()}</strong>
                    <span>{new Date(`${request.startDate}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</span>
                  </div>
                  <div><strong>{request.typeName}</strong><span>{request.days} day · awaiting approval</span></div>
                </div>
              ))}
              {upcoming.map((holiday) => (
                <div className="dashboard-event" key={holiday.date}>
                  <div className="dashboard-event-date">
                    <strong>{new Date(`${holiday.date}T00:00:00Z`).getUTCDate()}</strong>
                    <span>{new Date(`${holiday.date}T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}</span>
                  </div>
                  <div><strong>{holiday.name}</strong><span>Public holiday · no time needed</span></div>
                </div>
              ))}
              <Link className="dashboard-aside-link" to="/leave">All leave and balances</Link>
            </section>

            <section className="dashboard-team">
              <h2>Team this week</h2>
              <div className="dashboard-team-days">
                {['M', 'T', 'W', 'T', 'F'].map((day, index) => (
                  <span key={`${day}-${index}`} className={index === 4 ? 'weekend' : ''}>{day}</span>
                ))}
              </div>
              <p>You are all caught up. No leave or messages from your team need your attention.</p>
              {waiting && <span className="dashboard-team-count">{waiting.timesheets + waiting.leave} approvals waiting</span>}
              <Link to={waiting ? '/approvals' : '/dashboard'}>Open team calendar</Link>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
