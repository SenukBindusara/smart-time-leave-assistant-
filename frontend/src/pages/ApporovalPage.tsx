import { useEffect, useState } from 'react';
import { api } from '../api';
import { addDays, niceDay } from '../dates';

interface TimesheetApproval {
  id: string;
  weekStart: string;
  submittedAt: string | null;
  userId: string;
  userName: string;
}

interface LeaveApproval {
  id: string;
  userId: string;
  userName: string;
  typeName: string;
  startDate: string;
  endDate: string;
  partOfDay: string;
  days: number;
  originalText: string | null;
}

interface Entry {
  id: string;
  workDate: string;
  hours: number;
  source: string;
  status: string;
  note: string | null;
  projectCode: string | null;
  projectName: string | null;
}

interface TimesheetDetails {
  id: string;
  weekStart: string;
  entries: Entry[];
}

type ReviewTarget =
  | { kind: 'timesheet'; item: TimesheetApproval }
  | { kind: 'leave'; item: LeaveApproval };

type ApprovalFilter = 'all' | 'timesheets' | 'leave';

const FILTERS: { id: ApprovalFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'timesheets', label: 'Timesheets' },
  { id: 'leave', label: 'Leave' },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function formatHours(hours: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(hours);
}

function formatSubmittedAt(value: string | null) {
  if (!value) return 'Submitted for review';
  return `Submitted ${new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  })}`;
}

function formatLeaveDates(item: LeaveApproval) {
  const dateRange = item.startDate === item.endDate
    ? niceDay(item.startDate)
    : `${niceDay(item.startDate)} - ${niceDay(item.endDate)}`;
  const period = item.partOfDay === 'full'
    ? ''
    : ` · ${item.partOfDay === 'am' ? 'Morning' : 'Afternoon'}`;
  return `${dateRange}${period}`;
}

export default function ApprovalsPage() {
  const [timesheets, setTimesheets] = useState<TimesheetApproval[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveApproval[]>([]);
  const [filter, setFilter] = useState<ApprovalFilter>('all');
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [sheetDetails, setSheetDetails] = useState<TimesheetDetails | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    api<{ timesheets: TimesheetApproval[]; leave: LeaveApproval[] }>('/approvals')
      .then((result) => {
        if (!active) return;
        setTimesheets(result.timesheets);
        setLeaveRequests(result.leave);
      })
      .catch((cause: Error) => {
        if (active) setError(cause.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalCount = timesheets.length + leaveRequests.length;
  const visibleTimesheets = filter === 'leave' ? [] : timesheets;
  const visibleLeave = filter === 'timesheets' ? [] : leaveRequests;

  async function reload() {
    const result = await api<{ timesheets: TimesheetApproval[]; leave: LeaveApproval[] }>('/approvals');
    setTimesheets(result.timesheets);
    setLeaveRequests(result.leave);
  }

  async function openReview(target: ReviewTarget) {
    setReviewTarget(target);
    setReason('');
    setError('');
    setSheetDetails(null);
    if (target.kind !== 'timesheet') return;

    setBusyAction(`review:${target.item.id}`);
    try {
      const details = await api<TimesheetDetails>(`/timesheets/${target.item.id}/review`);
      setSheetDetails(details);
    } catch (cause) {
      setError((cause as Error).message);
      setReviewTarget(null);
    } finally {
      setBusyAction('');
    }
  }

  async function runAction(actionId: string, action: () => Promise<unknown>) {
    setError('');
    setMessage('');
    setBusyAction(actionId);
    try {
      await action();
      setReviewTarget(null);
      setSheetDetails(null);
      try {
        await reload();
        setMessage('Decision saved.');
      } catch (cause) {
        setError(`Decision saved, but approvals could not refresh: ${(cause as Error).message}`);
      }
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusyAction('');
    }
  }

  function decide(target: ReviewTarget, decision: 'approve' | 'return' | 'reject') {
    const key = `${target.kind}:${target.item.id}`;
    if (decision !== 'approve' && !reason.trim()) {
      setError('Add a reason before returning or rejecting this request.');
      return;
    }

    if (target.kind === 'timesheet') {
      if (decision === 'approve') {
        void runAction(key, () => api.post(`/timesheets/${target.item.id}/approve`));
      } else {
        void runAction(key, () =>
          api.post(`/timesheets/${target.item.id}/return`, { comment: reason.trim() }),
        );
      }
      return;
    }

    if (decision === 'approve') {
      void runAction(key, () => api.post(`/leave-requests/${target.item.id}/approve`));
    } else {
      void runAction(key, () =>
        api.post(`/leave-requests/${target.item.id}/reject`, { reason: reason.trim() }),
      );
    }
  }

  return (
    <div className="approvals-page">
      <header className="approvals-header">
        <div>
          <h1>Approvals</h1>
          <p>
            {loading
              ? 'Loading requests…'
              : `${totalCount} ${totalCount === 1 ? 'request' : 'requests'} waiting for your review`}
          </p>
        </div>
        <span className="approvals-header-count">{totalCount} waiting</span>
      </header>

      {error && <p className="approvals-alert approvals-alert-error" role="alert">{error}</p>}
      {message && <p className="approvals-alert approvals-alert-success" role="status">{message}</p>}

      <div className="approvals-notice">
        <strong>Manager approvals</strong>
        <span>Only requests from your direct reports appear here.</span>
      </div>

      <nav className="approvals-filters" aria-label="Filter approval requests">
        {FILTERS.map(({ id, label }) => {
          const count = id === 'all'
            ? totalCount
            : id === 'timesheets'
              ? timesheets.length
              : leaveRequests.length;
          return (
            <button
              type="button"
              key={id}
              className={filter === id ? 'active' : ''}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label} <span>{count}</span>
            </button>
          );
        })}
      </nav>

      <section className="approvals-list" aria-label="Pending approvals">
        {loading ? (
          <p className="approvals-empty">Loading approvals…</p>
        ) : totalCount === 0 ? (
          <div className="approvals-empty">
            <strong>You’re all caught up.</strong>
            <span>There are no timesheets or leave requests waiting for approval.</span>
          </div>
        ) : (
          <>
            {visibleLeave.map((item) => {
              const target: ReviewTarget = { kind: 'leave', item };
              const actionKey = `leave:${item.id}`;
              return (
                <article className="approval-row" key={`leave:${item.id}`}>
                  <span className="approval-avatar" aria-hidden="true">{initials(item.userName)}</span>
                  <div className="approval-person">
                    <strong>{item.userName}</strong>
                    <span>{item.typeName} · {formatLeaveDates(item)}</span>
                    {item.originalText && <small>{item.originalText}</small>}
                  </div>
                  <span className="approval-kind approval-kind-leave">Leave</span>
                  <strong className="approval-amount">
                    {formatHours(item.days)} {item.days === 1 ? 'day' : 'days'}
                  </strong>
                  <div className="approval-actions">
                    <button type="button" onClick={() => void openReview(target)}>Review</button>
                    <button
                      type="button"
                      className="approval-approve"
                      disabled={busyAction === actionKey}
                      onClick={() => decide(target, 'approve')}
                    >
                      {busyAction === actionKey ? 'Saving…' : 'Approve'}
                    </button>
                  </div>
                </article>
              );
            })}
            {visibleTimesheets.map((item) => {
              const target: ReviewTarget = { kind: 'timesheet', item };
              const actionKey = `timesheet:${item.id}`;
              return (
                <article className="approval-row" key={`timesheet:${item.id}`}>
                  <span className="approval-avatar" aria-hidden="true">{initials(item.userName)}</span>
                  <div className="approval-person">
                    <strong>{item.userName}</strong>
                    <span>Week of {niceDay(item.weekStart)} - {niceDay(addDays(item.weekStart, 4))}</span>
                    <small>{formatSubmittedAt(item.submittedAt)}</small>
                  </div>
                  <span className="approval-kind approval-kind-timesheet">Timesheet</span>
                  <strong className="approval-amount">Review</strong>
                  <div className="approval-actions">
                    <button
                      type="button"
                      disabled={busyAction === `review:${item.id}`}
                      onClick={() => void openReview(target)}
                    >
                      {busyAction === `review:${item.id}` ? 'Loading…' : 'Review'}
                    </button>
                    <button
                      type="button"
                      className="approval-approve"
                      disabled={busyAction === actionKey}
                      onClick={() => decide(target, 'approve')}
                    >
                      {busyAction === actionKey ? 'Saving…' : 'Approve'}
                    </button>
                  </div>
                </article>
              );
            })}
          </>
        )}
      </section>

      <p className="approvals-privacy-note">
        Timesheet reviews include confirmed hours and project details only.
      </p>

      {reviewTarget && (
        <div
          className="approval-dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !busyAction) setReviewTarget(null);
          }}
        >
          <section className="approval-dialog" role="dialog" aria-modal="true" aria-labelledby="approval-dialog-title">
            <header className="approval-dialog-header">
              <div>
                <span className={`approval-kind ${reviewTarget.kind === 'leave' ? 'approval-kind-leave' : 'approval-kind-timesheet'}`}>
                  {reviewTarget.kind === 'leave' ? 'Leave request' : 'Timesheet'}
                </span>
                <h2 id="approval-dialog-title">{reviewTarget.item.userName}</h2>
              </div>
              <button
                type="button"
                className="approval-dialog-close"
                aria-label="Close review"
                disabled={Boolean(busyAction)}
                onClick={() => setReviewTarget(null)}
              >
                ×
              </button>
            </header>

            {reviewTarget.kind === 'leave' ? (
              <div className="approval-dialog-content">
                <dl className="approval-summary">
                  <div><dt>Leave type</dt><dd>{reviewTarget.item.typeName}</dd></div>
                  <div><dt>Dates</dt><dd>{formatLeaveDates(reviewTarget.item)}</dd></div>
                  <div><dt>Duration</dt><dd>{formatHours(reviewTarget.item.days)} days</dd></div>
                </dl>
                {reviewTarget.item.originalText && (
                  <p className="approval-request-note">{reviewTarget.item.originalText}</p>
                )}
              </div>
            ) : (
              <div className="approval-dialog-content">
                <p className="approval-week-range">
                  Week of {niceDay(reviewTarget.item.weekStart)} - {niceDay(addDays(reviewTarget.item.weekStart, 4))}
                </p>
                {busyAction === `review:${reviewTarget.item.id}` ? (
                  <p className="approvals-empty">Loading timesheet details…</p>
                ) : sheetDetails?.id === reviewTarget.item.id ? (
                  <>
                    <div className="approval-hours-total">
                      <span>Total confirmed time</span>
                      <strong>{formatHours(sheetDetails.entries.reduce((total, entry) => total + entry.hours, 0))}h</strong>
                    </div>
                    {sheetDetails.entries.length === 0 ? (
                      <p className="approvals-empty">This timesheet has no entries.</p>
                    ) : (
                      <ul className="approval-entry-list">
                        {sheetDetails.entries.map((entry) => (
                          <li key={entry.id}>
                            <span>
                              <strong>{entry.note || entry.projectName || (entry.source === 'leave' ? 'Approved leave' : 'Time entry')}</strong>
                              <small>{niceDay(entry.workDate)} · {entry.projectCode ?? (entry.source === 'leave' ? 'Leave' : 'No project')}</small>
                            </span>
                            <b>{formatHours(entry.hours)}h</b>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <p className="approvals-empty">Timesheet details are not available.</p>
                )}
              </div>
            )}

            {reviewTarget.kind === 'leave' ? (
              <label className="approval-reason-field">
                Reason for rejecting <span>(required only to reject)</span>
                <textarea
                  value={reason}
                  maxLength={1000}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Add a reason for the employee"
                />
              </label>
            ) : (
              <label className="approval-reason-field">
                Return comment <span>(required only to return)</span>
                <textarea
                  value={reason}
                  maxLength={1000}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Tell the employee what needs to change"
                />
              </label>
            )}

            <footer className="approval-dialog-actions">
              {reviewTarget.kind === 'leave' ? (
                <>
                  <button
                    type="button"
                    className="approval-secondary-danger"
                    disabled={Boolean(busyAction)}
                    onClick={() => decide(reviewTarget, 'reject')}
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    className="approval-approve"
                    disabled={Boolean(busyAction)}
                    onClick={() => decide(reviewTarget, 'approve')}
                  >
                    Approve leave
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="approval-secondary-danger"
                    disabled={Boolean(busyAction) || !reason.trim()}
                    onClick={() => decide(reviewTarget, 'return')}
                  >
                    Return for changes
                  </button>
                  <button
                    type="button"
                    className="approval-approve"
                    disabled={Boolean(busyAction) || !sheetDetails}
                    onClick={() => decide(reviewTarget, 'approve')}
                  >
                    Approve timesheet
                  </button>
                </>
              )}
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
