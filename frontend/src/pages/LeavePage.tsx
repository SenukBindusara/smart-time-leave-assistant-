import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';
import { addDays, niceDay, today } from '../dates';

interface LeaveType {
  id: string;
  code: string;
  name: string;
  yearlyAllowance: number;
  allowNegative: boolean;
  tracksBalance: boolean;
}

interface Balance {
  leaveTypeId: string;
  code: string;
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
  decisionReason: string | null;
}

interface PublicHoliday {
  date: string;
  name: string;
}

interface WorkSchedule {
  workingDays: number[] | null;
}

interface LeavePageData {
  types: LeaveType[];
  balances: Balance[];
  requests: LeaveRequest[];
  holidays: PublicHoliday[];
  workingDays: number[];
}

const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];
const EMPTY_DATA: LeavePageData = {
  types: [],
  balances: [],
  requests: [],
  holidays: [],
  workingDays: DEFAULT_WORKING_DAYS,
};
const CURRENT_YEAR = new Date().getFullYear();

async function fetchLeavePageData(): Promise<LeavePageData> {
  const [types, balances, requests, holidays, schedule] = await Promise.all([
    api<LeaveType[]>('/leave-types'),
    api<Balance[]>('/leave-balances/me'),
    api<LeaveRequest[]>('/leave-requests/mine'),
    api<PublicHoliday[]>('/public-holidays'),
    api<WorkSchedule>('/me'),
  ]);
  return {
    types,
    balances,
    requests,
    holidays,
    workingDays: schedule.workingDays ?? DEFAULT_WORKING_DAYS,
  };
}

function formatDays(days: number) {
  return Number.isInteger(days) ? String(days) : days.toFixed(1);
}

function formatDateRange(startDate: string, endDate: string) {
  if (startDate === endDate) return niceDay(startDate);
  return `${niceDay(startDate)} - ${niceDay(endDate)}`;
}

function nextFriday(date: string) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  return addDays(date, ((5 - weekday + 7) % 7) || 7);
}

function isWorkingDate(date: string, workingDays: number[], holidays: Set<string>) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
  return workingDays.includes(weekday) && !holidays.has(date);
}

function eligibleWorkingDates(
  startDate: string,
  endDate: string,
  workingDays: number[],
  holidays: Set<string>,
) {
  const dates: string[] = [];
  if (!startDate || !endDate || endDate < startDate) return dates;
  for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
    if (isWorkingDate(date, workingDays, holidays)) dates.push(date);
  }
  return dates;
}

function nextWorkingDate(startDate: string, workingDays: number[], holidays: Set<string>) {
  let date = startDate;
  for (let day = 0; day < 366; day += 1) {
    if (isWorkingDate(date, workingDays, holidays)) return date;
    date = addDays(date, 1);
  }
  return null;
}

function nextAvailableFriday(startDate: string, workingDays: number[], holidays: Set<string>) {
  let date = nextFriday(startDate);
  for (let week = 0; week < 53; week += 1) {
    if (isWorkingDate(date, workingDays, holidays)) return date;
    date = addDays(date, 7);
  }
  return null;
}

export default function LeavePage() {
  const [data, setData] = useState<LeavePageData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [partOfDay, setPartOfDay] = useState<'full' | 'am' | 'pm'>('full');
  const [reason, setReason] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);

  useEffect(() => {
    let active = true;
    fetchLeavePageData()
      .then((loaded) => {
        if (!active) return;
        setData(loaded);
        setLeaveTypeId((current) => current || loaded.types[0]?.id || '');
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

  const selectedType = data.types.find((type) => type.id === leaveTypeId);
  const requestedYear = Number(startDate.slice(0, 4));
  const selectedBalance = data.balances.find(
    (balance) => balance.leaveTypeId === leaveTypeId && balance.year === requestedYear,
  );
  const currentBalances = data.balances.filter((balance) => balance.year === CURRENT_YEAR);
  const requestedEndDate = partOfDay === 'full' ? endDate : startDate;
  const holidayDates = new Set(data.holidays.map((holiday) => holiday.date));
  const eligibleDates = eligibleWorkingDates(
    startDate,
    requestedEndDate,
    data.workingDays,
    holidayDates,
  );
  const noWorkingDays = !loading && eligibleDates.length === 0;
  const upcomingHolidays = data.holidays
    .filter((holiday) => holiday.date >= today())
    .slice(0, 3);

  async function reload() {
    setData(await fetchLeavePageData());
  }

  function chooseQuickDate(kind: 'sick-today' | 'half-tomorrow' | 'friday') {
    const now = today();
    const date = kind === 'sick-today'
      ? now
      : kind === 'half-tomorrow'
        ? nextWorkingDate(addDays(now, 1), data.workingDays, holidayDates)
        : nextAvailableFriday(now, data.workingDays, holidayDates);
    if (!date) {
      setError('No eligible working dates were found in the next year.');
      return;
    }
    setStartDate(date);
    setEndDate(date);
    setPartOfDay(kind === 'half-tomorrow' ? 'am' : 'full');
    if (kind === 'sick-today') {
      const sickType = data.types.find((type) => type.code === 'sick');
      if (sickType) setLeaveTypeId(sickType.id);
    }
    setReviewing(false);
    setError('');
  }

  function reviewRequest(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!leaveTypeId) {
      setError('Choose a leave type before continuing.');
      return;
    }
    if (endDate < startDate) {
      setError('The end date must be on or after the start date.');
      return;
    }
    if (startDate.slice(0, 4) !== requestedEndDate.slice(0, 4)) {
      setError('Split leave that crosses into a new year into two requests.');
      return;
    }
    if (eligibleDates.length === 0) {
      setError('There are no working days in this range. Choose a scheduled workday that is not a public holiday.');
      return;
    }
    setReviewing(true);
  }

  async function confirmRequest() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const result = await api.post<{ warnings: string[] }>('/leave-requests', {
        leaveTypeId,
        startDate,
        endDate: requestedEndDate,
        partOfDay,
        originalText: reason.trim() || undefined,
      });
      setMessage(['Request sent to your manager.', ...result.warnings].join('\n'));
      setReason('');
      setReviewing(false);
      try {
        await reload();
      } catch (cause) {
        setError(`Your request was sent, but the page could not refresh: ${(cause as Error).message}`);
      }
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function cancel(id: string) {
    setError('');
    setBusy(true);
    try {
      await api.post(`/leave-requests/${id}/cancel`);
      await reload();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="leave-page">
      <header className="leave-heading">
        <div>
          <h1>Leave</h1>
          <p>Request time off and review your leave balance before you send it.</p>
        </div>
        <button
          className="leave-policy-toggle"
          type="button"
          aria-expanded={showPolicy}
          onClick={() => setShowPolicy((visible) => !visible)}
        >
          {showPolicy ? 'Hide policy' : 'Leave policy'}
        </button>
      </header>

      {error && <p className="leave-alert leave-alert-error" role="alert">{error}</p>}
      {message && <p className="leave-alert leave-alert-success" role="status">{message}</p>}

      <div className="leave-layout">
        <div className="leave-main-column">
          <section className="leave-card leave-request-card">
            <header className="leave-card-heading">
              <div>
                <h2>Request leave</h2>
                <p>Choose your dates and type. You can review the details before anything is sent.</p>
              </div>
            </header>

            {!reviewing ? (
              <>
                <div className="leave-quick-options" aria-label="Quick date options">
                  {data.types.some((type) => type.code === 'sick') && (
                    <button type="button" disabled={loading} onClick={() => chooseQuickDate('sick-today')}>Sick today</button>
                  )}
                  <button type="button" disabled={loading} onClick={() => chooseQuickDate('half-tomorrow')}>Half day next workday</button>
                  <button type="button" disabled={loading} onClick={() => chooseQuickDate('friday')}>Off next available Friday</button>
                </div>

                <form className="leave-form" onSubmit={reviewRequest}>
                  <label>
                    Leave type
                    <select
                      value={leaveTypeId}
                      onChange={(event) => setLeaveTypeId(event.target.value)}
                      required
                      disabled={loading}
                    >
                      {data.types.map((type) => (
                        <option key={type.id} value={type.id}>{type.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Part of day
                    <select
                      value={partOfDay}
                      onChange={(event) => setPartOfDay(event.target.value as 'full' | 'am' | 'pm')}
                    >
                      <option value="full">Full day(s)</option>
                      <option value="am">Morning only</option>
                      <option value="pm">Afternoon only</option>
                    </select>
                  </label>
                  <label>
                    From
                    <input
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      required
                    />
                  </label>
                  {partOfDay === 'full' && (
                    <label>
                      To
                      <input
                        type="date"
                        value={endDate}
                        min={startDate}
                        onChange={(event) => setEndDate(event.target.value)}
                        required
                      />
                    </label>
                  )}
                  <label className="leave-note-field">
                    Note for your manager <span>(optional)</span>
                    <input
                      value={reason}
                      maxLength={1000}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Add context for your request"
                    />
                  </label>
                  {noWorkingDays && (
                    <p className="leave-range-warning" role="status">
                      This date range has no scheduled working days outside public holidays. Choose another date.
                    </p>
                  )}
                  <div className="leave-form-actions">
                    <button className="leave-primary-button" type="submit" disabled={loading || busy || noWorkingDays}>
                      Review request
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <section className="leave-review" aria-label="Request summary">
                <header className="leave-review-heading">
                  <div>
                    <h3>Here’s what you selected</h3>
                    <p>Check these details before sending your request.</p>
                  </div>
                  <button type="button" className="leave-text-button" onClick={() => setReviewing(false)}>
                    Edit details
                  </button>
                </header>
                <div className="leave-review-grid">
                  <div className="leave-review-item">
                    <span>TYPE</span>
                    <strong>{selectedType?.name ?? 'Leave'}</strong>
                  </div>
                  <div className="leave-review-item">
                    <span>DATES</span>
                    <strong>{formatDateRange(startDate, requestedEndDate)}</strong>
                  </div>
                  <div className="leave-review-item">
                    <span>WORKING DAYS</span>
                    <strong>{eligibleDates.length}</strong>
                  </div>
                  <div className="leave-review-item leave-review-balance">
                    <span>AVAILABLE BALANCE</span>
                    <strong>
                      {selectedType?.tracksBalance
                        ? selectedBalance
                          ? `${formatDays(selectedBalance.daysLeft)} days`
                          : 'No balance on file'
                        : 'Not balance-tracked'}
                    </strong>
                  </div>
                </div>
                <p className="leave-review-period">
                  {partOfDay === 'full' ? 'Full day(s)' : partOfDay === 'am' ? 'Morning only' : 'Afternoon only'}
                </p>
                {noWorkingDays && (
                  <p className="leave-range-warning" role="alert">
                    This date range has no scheduled working days outside public holidays. Change the dates to continue.
                  </p>
                )}
                {reason.trim() && <p className="leave-review-note"><strong>Note:</strong> {reason.trim()}</p>}
                <div className="leave-review-actions">
                  <button type="button" className="leave-secondary-button" onClick={() => setReviewing(false)}>
                    Change details
                  </button>
                  <button
                    type="button"
                    className="leave-primary-button"
                    onClick={() => void confirmRequest()}
                    disabled={busy || noWorkingDays}
                  >
                    {busy ? 'Sending…' : 'Confirm & send request'}
                  </button>
                </div>
              </section>
            )}
          </section>

          <section className="leave-card leave-requests-card">
            <header className="leave-card-heading leave-requests-heading">
              <div>
                <h2>My requests</h2>
                <p>Your submitted leave requests and their latest status.</p>
              </div>
              <span className="leave-request-count">{data.requests.length}</span>
            </header>
            {loading ? (
              <p className="leave-empty-state">Loading your requests…</p>
            ) : data.requests.length === 0 ? (
              <p className="leave-empty-state">You haven’t requested any leave yet.</p>
            ) : (
              <div className="leave-request-list">
                {data.requests.map((request) => (
                  <article className="leave-request-row" key={request.id}>
                    <div className="leave-request-description">
                      <strong>{request.typeName}</strong>
                      <span>
                        {formatDateRange(request.startDate, request.endDate)}
                        {request.partOfDay !== 'full' && ` · ${request.partOfDay === 'am' ? 'Morning' : 'Afternoon'}`}
                      </span>
                      {request.decisionReason && <small>{request.decisionReason}</small>}
                    </div>
                    <strong className="leave-request-days">
                      {formatDays(request.days)} {request.days === 1 ? 'day' : 'days'}
                    </strong>
                    <span className={`leave-status leave-status-${request.status}`}>{request.status}</span>
                    <div className="leave-request-action">
                      {['pending', 'approved'].includes(request.status) && (
                        <button
                          type="button"
                          className="leave-text-button"
                          onClick={() => void cancel(request.id)}
                          disabled={busy}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="leave-aside">
          <section className="leave-balance-card">
            <header className="leave-aside-heading">
              <h2>Balances {CURRENT_YEAR}</h2>
              <span>Year ends 31 Dec</span>
            </header>
            {loading ? (
              <p className="leave-aside-empty">Loading balances…</p>
            ) : currentBalances.length === 0 ? (
              <p className="leave-aside-empty">No balances are available for this year.</p>
            ) : (
              currentBalances.map((balance) => {
                const type = data.types.find((item) => item.id === balance.leaveTypeId);
                const allowance = type?.yearlyAllowance ?? 0;
                const remaining = allowance > 0
                  ? Math.max(0, Math.min(100, (balance.daysLeft / allowance) * 100))
                  : 0;
                return (
                  <div className="leave-balance-item" key={`${balance.leaveTypeId}-${balance.year}`}>
                    <div className="leave-balance-line">
                      <strong>{balance.name}</strong>
                      <span><b>{formatDays(balance.daysLeft)}</b> / {formatDays(allowance)} days</span>
                    </div>
                    <div
                      className="leave-balance-track"
                      role="progressbar"
                      aria-label={`${balance.name} remaining balance`}
                      aria-valuemin={0}
                      aria-valuemax={allowance}
                      aria-valuenow={Math.max(0, balance.daysLeft)}
                    >
                      <span style={{ width: `${remaining}%` }} />
                    </div>
                    <small>
                      {type?.allowNegative
                        ? 'Requests may exceed this balance.'
                        : 'Requests are checked against your available balance.'}
                    </small>
                  </div>
                );
              })
            )}
            {showPolicy && (
              <div className="leave-policy-list">
                <h3>Leave policy</h3>
                {data.types.map((type) => (
                  <p key={type.id}>
                    <strong>{type.name}:</strong>{' '}
                    {type.tracksBalance
                      ? `${formatDays(type.yearlyAllowance)} days per year${type.allowNegative ? '; negative balance allowed' : ''}.`
                      : 'Does not use a leave balance.'}
                  </p>
                ))}
                <p>Requests that cross into a new year must be submitted separately.</p>
              </div>
            )}
          </section>

          <section className="leave-card leave-holidays-card">
            <header className="leave-card-heading">
              <div>
                <h2>Public holidays</h2>
                <p>Upcoming dates in your holiday calendar.</p>
              </div>
            </header>
            {loading ? (
              <p className="leave-empty-state">Loading holidays…</p>
            ) : upcomingHolidays.length === 0 ? (
              <p className="leave-empty-state">No upcoming public holidays are listed.</p>
            ) : (
              <ul className="leave-holiday-list">
                {upcomingHolidays.map((holiday) => (
                  <li key={`${holiday.date}-${holiday.name}`}>
                    <strong>{holiday.name}</strong>
                    <span>{niceDay(holiday.date)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="leave-holiday-note">Public holidays are excluded when eligible working days are calculated.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
