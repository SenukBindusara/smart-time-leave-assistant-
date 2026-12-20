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

function makeDemoLeaveData(): LeavePageData {
  const year = Number(today().slice(0, 4));
  const workingDays = DEFAULT_WORKING_DAYS;
  const holidays: PublicHoliday[] = [
    { date: `${year}-12-25`, name: 'Christmas Day' },
    { date: `${year + 1}-01-14`, name: 'Demo holiday' },
    { date: `${year + 1}-02-01`, name: 'Company recharge day' },
  ];
  const holidayDates = new Set(holidays.map((holiday) => holiday.date));
  const pendingDate = nextWorkingDate(addDays(today(), 1), workingDays, holidayDates) ?? today();
  const previousDate = addDays(today(), -7);
  const olderDate = addDays(today(), -18);
  const oldestDate = addDays(today(), -35);
  const types: LeaveType[] = [
    { id: 'demo-annual', code: 'annual', name: 'Annual leave', yearlyAllowance: 14, allowNegative: false, tracksBalance: true },
    { id: 'demo-sick', code: 'sick', name: 'Sick leave', yearlyAllowance: 7, allowNegative: true, tracksBalance: true },
    { id: 'demo-unpaid', code: 'unpaid', name: 'Unpaid leave', yearlyAllowance: 0, allowNegative: false, tracksBalance: false },
  ];
  return {
    types,
    balances: [
      { leaveTypeId: 'demo-annual', code: 'annual', name: 'Annual leave', year, daysLeft: 8.5 },
      { leaveTypeId: 'demo-sick', code: 'sick', name: 'Sick leave', year, daysLeft: 6 },
    ],
    requests: [
      {
        id: 'demo-request-pending',
        typeName: 'Annual leave',
        startDate: pendingDate,
        endDate: pendingDate,
        partOfDay: 'am',
        days: 0.5,
        status: 'pending',
        decisionReason: null,
      },
      {
        id: 'demo-request-approved',
        typeName: 'Annual leave',
        startDate: previousDate,
        endDate: previousDate,
        partOfDay: 'full',
        days: 1,
        status: 'approved',
        decisionReason: null,
      },
      {
        id: 'demo-request-sick',
        typeName: 'Sick leave',
        startDate: olderDate,
        endDate: olderDate,
        partOfDay: 'full',
        days: 1,
        status: 'approved',
        decisionReason: null,
      },
      {
        id: 'demo-request-rejected',
        typeName: 'Annual leave',
        startDate: oldestDate,
        endDate: addDays(oldestDate, 1),
        partOfDay: 'full',
        days: 2,
        status: 'rejected',
        decisionReason: 'Please coordinate with the team before booking these dates.',
      },
    ],
    holidays,
    workingDays,
  };
}

interface ParsedLeaveRequest {
  startDate: string;
  endDate: string;
  partOfDay: 'full' | 'am' | 'pm';
  leaveTypeCode?: string;
}

function parseLeaveRequest(
  text: string,
  currentDate: string,
  workingDays: number[],
  holidays: Set<string>,
): ParsedLeaveRequest | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  const partOfDay: ParsedLeaveRequest['partOfDay'] = /\b(afternoon|pm)\b/.test(normalized)
    ? 'pm'
    : /\b(half|morning|am)\b/.test(normalized)
      ? 'am'
      : 'full';
  const leaveTypeCode = /\bsick\b/.test(normalized)
    ? 'sick'
    : /\b(annual|vacation|pto)\b/.test(normalized)
      ? 'annual'
      : undefined;

  if (/\bsick\s+today\b/.test(normalized)) {
    return { startDate: currentDate, endDate: currentDate, partOfDay: 'full', leaveTypeCode: 'sick' };
  }
  if (/\bhalf\s+day\s+tomorrow\b/.test(normalized)) {
    const date = nextWorkingDate(addDays(currentDate, 1), workingDays, holidays);
    return date ? { startDate: date, endDate: date, partOfDay: 'am', leaveTypeCode } : null;
  }
  if (/\bnext\s+friday\b/.test(normalized)) {
    const date = nextAvailableFriday(currentDate, workingDays, holidays);
    return date ? { startDate: date, endDate: date, partOfDay, leaveTypeCode } : null;
  }
  if (/\btomorrow\b/.test(normalized)) {
    const date = nextWorkingDate(addDays(currentDate, 1), workingDays, holidays);
    return date ? { startDate: date, endDate: date, partOfDay, leaveTypeCode } : null;
  }

  const isoRange = normalized.match(/\b(\d{4}-\d{2}-\d{2})(?:\s+(?:to|through|-)\s+(\d{4}-\d{2}-\d{2}))?\b/);
  if (isoRange) {
    return {
      startDate: isoRange[1],
      endDate: isoRange[2] ?? isoRange[1],
      partOfDay,
      leaveTypeCode,
    };
  }

  const monthNames = [
    'january', 'february', 'march', 'april', 'may', 'june',
    'july', 'august', 'september', 'october', 'november', 'december',
  ];
  const range = normalized.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:to|through|-)\s*(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)(?:\s+(\d{4}))?\b/);
  const single = normalized.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+)(?:\s+(\d{4}))?\b/);
  const monthText = range?.[3] ?? single?.[2];
  if (!monthText) return null;
  const month = monthNames.findIndex((name) => name.startsWith(monthText));
  if (month < 0) return null;
  const firstDay = Number(range?.[1] ?? single?.[1]);
  const lastDay = Number(range?.[2] ?? firstDay);
  const yearText = range?.[4] ?? single?.[3];
  let year = yearText ? Number(yearText) : Number(currentDate.slice(0, 4));
  const start = new Date(Date.UTC(year, month, firstDay));
  const end = new Date(Date.UTC(year, month, lastDay));
  if (
    start.getUTCMonth() !== month || start.getUTCDate() !== firstDay ||
    end.getUTCMonth() !== month || end.getUTCDate() !== lastDay || lastDay < firstDay
  ) return null;
  let startDate = start.toISOString().slice(0, 10);
  let endDate = end.toISOString().slice(0, 10);
  if (!yearText && endDate < currentDate) {
    year += 1;
    startDate = new Date(Date.UTC(year, month, firstDay)).toISOString().slice(0, 10);
    endDate = new Date(Date.UTC(year, month, lastDay)).toISOString().slice(0, 10);
  }
  return { startDate, endDate, partOfDay, leaveTypeCode };
}

export default function LeavePage() {
  const demoMode = new URLSearchParams(window.location.search).get('demo') === '1';
  const [data, setData] = useState<LeavePageData>(() =>
    demoMode ? makeDemoLeaveData() : EMPTY_DATA,
  );
  const [loading, setLoading] = useState(!demoMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [leaveTypeId, setLeaveTypeId] = useState(demoMode ? 'demo-annual' : '');
  const [startDate, setStartDate] = useState(today());
  const [endDate, setEndDate] = useState(today());
  const [partOfDay, setPartOfDay] = useState<'full' | 'am' | 'pm'>('full');
  const [reason, setReason] = useState('');
  const [requestText, setRequestText] = useState('');
  const [showDetails, setShowDetails] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);

  useEffect(() => {
    if (demoMode) return;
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
  }, [demoMode]);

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
    setRequestText(
      kind === 'sick-today'
        ? 'Sick today'
        : kind === 'half-tomorrow'
          ? 'Half day tomorrow'
          : 'Off next Friday',
    );
    if (kind === 'sick-today') {
      const sickType = data.types.find((type) => type.code === 'sick');
      if (sickType) setLeaveTypeId(sickType.id);
    }
    setReviewing(false);
    setError('');
  }

  function checkPrompt(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    const parsed = parseLeaveRequest(requestText, today(), data.workingDays, holidayDates);
    if (!parsed) {
      setError('I couldn’t identify those dates. Try “sick today”, “half day tomorrow”, “off next Friday”, or a date range such as “6th to 8th January”.');
      return;
    }

    const requestedYearEnd = parsed.partOfDay === 'full' ? parsed.endDate : parsed.startDate;
    if (parsed.endDate < parsed.startDate) {
      setError('The end date must be on or after the start date.');
      return;
    }
    if (parsed.startDate.slice(0, 4) !== requestedYearEnd.slice(0, 4)) {
      setError('Split leave that crosses into a new year into two requests.');
      return;
    }
    const dates = eligibleWorkingDates(
      parsed.startDate,
      requestedYearEnd,
      data.workingDays,
      holidayDates,
    );
    if (dates.length === 0) {
      setError('There are no working days in this range. Try a scheduled workday that is not a public holiday.');
      return;
    }
    if (parsed.leaveTypeCode) {
      const type = data.types.find((item) =>
        item.code === parsed.leaveTypeCode ||
        (parsed.leaveTypeCode === 'annual' && item.name.toLowerCase().includes('annual')),
      );
      if (!type) {
        setError(`Your account doesn’t have a ${parsed.leaveTypeCode} leave type. Choose another request.`);
        return;
      }
      setLeaveTypeId(type.id);
    }
    setStartDate(parsed.startDate);
    setEndDate(parsed.endDate);
    setPartOfDay(parsed.partOfDay);
    setReviewing(true);
    setShowDetails(false);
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
      if (demoMode) {
        const newRequest: LeaveRequest = {
          id: `demo-request-${Date.now()}`,
          typeName: selectedType?.name ?? 'Leave',
          startDate,
          endDate: requestedEndDate,
          partOfDay,
          days: partOfDay === 'full' ? eligibleDates.length : 0.5,
          status: 'pending',
          decisionReason: null,
        };
        setData((current) => ({
          ...current,
          requests: [newRequest, ...current.requests],
          balances: current.balances.map((balance) =>
            balance.leaveTypeId === leaveTypeId && balance.year === requestedYear
              ? { ...balance, daysLeft: Math.max(0, balance.daysLeft - newRequest.days) }
              : balance,
          ),
        }));
        setMessage('Demo request added locally. No data was sent to the server.');
        setReason('');
        setRequestText('');
        setReviewing(false);
        return;
      }
      const result = await api.post<{ warnings: string[] }>('/leave-requests', {
        leaveTypeId,
        startDate,
        endDate: requestedEndDate,
        partOfDay,
        originalText: [requestText.trim(), reason.trim()].filter(Boolean).join('\n') || undefined,
      });
      setMessage(['Request sent to your manager.', ...result.warnings].join('\n'));
      setReason('');
      setRequestText('');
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
      if (demoMode) {
        setData((current) => ({
          ...current,
          requests: current.requests.map((request) =>
            request.id === id ? { ...request, status: 'cancelled' } : request,
          ),
        }));
        return;
      }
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
          <p>Choose your dates and leave type. Review the details before anything is sent.</p>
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

      {demoMode && (
        <p className="leave-demo-banner" role="status">
          Demo preview: sample balances and requests are shown. Changes stay in this browser session.
        </p>
      )}
      {error && <p className="leave-alert leave-alert-error" role="alert">{error}</p>}
      {message && <p className="leave-alert leave-alert-success" role="status">{message}</p>}

      <div className="leave-layout">
        <div className="leave-main-column">
          <section className="leave-card leave-request-card">
            <header className="leave-card-heading">
              <div>
                <h2>Request leave</h2>
                <p>Tell your manager why you need time off, then choose the dates and leave type.</p>
              </div>
            </header>

            {!reviewing ? (
              <>
                <form className="leave-prompt-form" onSubmit={checkPrompt}>
                  <span aria-hidden="true">✦</span>
                  <input
                    value={requestText}
                    onChange={(event) => setRequestText(event.target.value)}
                    placeholder="e.g. Off next Friday afternoon, or annual leave 6th to 8th January"
                    aria-label="Describe the leave you need"
                    maxLength={1000}
                  />
                  <button className="leave-check-button" type="submit" disabled={loading || busy}>
                    Check
                  </button>
                </form>

                <div className="leave-quick-options" aria-label="Quick date options">
                  {data.types.some((type) => type.code === 'sick') && (
                    <button type="button" disabled={loading} onClick={() => chooseQuickDate('sick-today')}>Sick today</button>
                  )}
                  <button type="button" disabled={loading} onClick={() => chooseQuickDate('half-tomorrow')}>Half day tomorrow</button>
                  <button type="button" disabled={loading} onClick={() => chooseQuickDate('friday')}>Off next Friday</button>
                </div>

                <button
                  className="leave-details-toggle"
                  type="button"
                  aria-expanded={showDetails}
                  onClick={() => setShowDetails((visible) => !visible)}
                >
                  {showDetails ? 'Hide date and type details' : 'Edit dates and leave type'}
                </button>

                {showDetails && (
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
                      Additional note for your manager <span>(optional)</span>
                      <input
                        value={reason}
                        maxLength={1000}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Add extra context"
                      />
                    </label>
                    {noWorkingDays && (
                      <p className="leave-range-warning" role="status">
                        This date range has no scheduled working days outside public holidays. Choose another date.
                      </p>
                    )}
                    <div className="leave-form-actions">
                      <button className="leave-primary-button" type="submit" disabled={loading || busy || noWorkingDays}>
                        Review details
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : (
              <section className="leave-review" aria-label="Request summary">
                <header className="leave-review-heading">
                  <div>
                    <h3>Here’s what I understood</h3>
                    <p>Check these details before sending your request.</p>
                  </div>
                  <button
                    type="button"
                    className="leave-text-button"
                    onClick={() => {
                      setReviewing(false);
                      setShowDetails(true);
                    }}
                  >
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
                {requestText.trim() && <p className="leave-review-note"><strong>Your request:</strong> {requestText.trim()}</p>}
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
