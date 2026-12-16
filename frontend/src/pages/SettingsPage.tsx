import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';

interface Me {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  managerId: string | null;
  employmentType: string;
  hoursPerDay: number | null;
  workingDays: number[] | null;
  roles: string[];
}

const SETTINGS_SECTIONS = [
  { id: 'settings-profile', label: 'Profile' },
  { id: 'settings-work-week', label: 'Working week' },
  { id: 'settings-notifications', label: 'Notifications' },
  { id: 'settings-privacy', label: 'Privacy & sources' },
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const NOTIFICATION_EVENTS = [
  'Timesheet returned',
  'Leave approved or rejected',
  'Submit reminder',
  'New suggestions ready',
  'Teammate away on a shared project',
];

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}

function readableRole(role: string) {
  return role.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordOpen, setPasswordOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [activeSection, setActiveSection] = useState('settings-profile');

  useEffect(() => {
    let active = true;
    api<Me>('/me')
      .then((profile) => {
        if (!active) return;
        setMe(profile);
        setName(profile.name);
        setPhone(profile.phone ?? '');
      })
      .catch((error: Error) => {
        if (active) setLoadError(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    setSavingProfile(true);
    try {
      const updated = await api.patch<Pick<Me, 'id' | 'name' | 'phone' | 'email'>>('/me', {
        name,
        phone: phone.trim() === '' ? null : phone,
      });
      setMe((profile) => profile ? { ...profile, name: updated.name, phone: updated.phone } : profile);
      setProfileMsg('Your profile has been updated.');
      setEditingProfile(false);
    } catch (error) {
      setProfileErr((error as Error).message);
    } finally {
      setSavingProfile(false);
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault();
    setPwMsg('');
    setPwErr('');
    setSavingPassword(true);
    try {
      await api.post('/me/change-password', { currentPassword: current, newPassword: next });
      setPwMsg('Password changed.');
      setCurrent('');
      setNext('');
      setPasswordOpen(false);
    } catch (error) {
      setPwErr((error as Error).message);
    } finally {
      setSavingPassword(false);
    }
  }

  function cancelProfileEdit() {
    if (!me) return;
    setName(me.name);
    setPhone(me.phone ?? '');
    setProfileErr('');
    setEditingProfile(false);
  }

  if (!me) {
    return (
      <div className="settings-page">
        <h1>Settings</h1>
        {loadError ? (
          <p className="error settings-load-error" role="alert">{loadError}</p>
        ) : (
          <p className="settings-loading">Loading your settings…</p>
        )}
      </div>
    );
  }

  const workingDays = me.workingDays ?? [];
  const hoursPerDay = me.hoursPerDay === null ? 'Not set by HR' : `${me.hoursPerDay} hours a day`;

  return (
    <div className="settings-page">
      <header className="settings-heading">
        <h1>Settings</h1>
        <p>Your profile, working week, reminders and privacy.</p>
      </header>

      <div className="settings-layout">
        <nav className="settings-nav" aria-label="Settings sections">
          {SETTINGS_SECTIONS.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              className={activeSection === section.id ? 'active' : ''}
              onClick={() => setActiveSection(section.id)}
            >
              {section.label}
            </a>
          ))}
        </nav>

        <div className="settings-content">
          <section className="settings-panel profile-panel" id="settings-profile">
            <div className="profile-summary">
              <span className="profile-avatar">{initials(me.name)}</span>
              <div className="profile-identity">
                <h2>{me.name}</h2>
                <p>{me.employmentType} · {me.roles.map(readableRole).join(' · ')}</p>
              </div>
              <span className="managed-badge">Managed by your company’s sign-in</span>
            </div>

            <div className="profile-facts">
              <div><small>Work email</small><strong>{me.email}</strong></div>
              <div><small>Phone</small><strong>{me.phone || 'Not added'}</strong></div>
              <div><small>Work schedule</small><strong>{hoursPerDay}</strong></div>
              <div>
                <small>Working days</small>
                <strong>{workingDays.length ? workingDays.map((day) => WEEKDAYS[day - 1]).join(', ') : 'Not set by HR'}</strong>
              </div>
              <div><small>Manager</small><strong>{me.managerId ? 'Assigned by HR' : 'Not assigned'}</strong></div>
            </div>

            <div className="profile-card-footer">
              <span>Email, roles and schedule are managed by your company.</span>
              <button
                type="button"
                className="settings-text-button"
                onClick={() => {
                  setProfileMsg('');
                  setEditingProfile((editing) => !editing);
                }}
              >
                {editingProfile ? 'Close profile editor' : 'Edit name or phone'}
              </button>
            </div>

            {profileMsg && <p className="success settings-message" role="status">{profileMsg}</p>}
            {editingProfile && (
              <form className="settings-edit-form" onSubmit={saveProfile}>
                <label>
                  Name
                  <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required />
                </label>
                <label>
                  Phone
                  <input
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+94 77 123 4567"
                    maxLength={20}
                  />
                </label>
                {profileErr && <p className="error settings-form-message" role="alert">{profileErr}</p>}
                <div className="settings-form-actions">
                  <button type="button" onClick={cancelProfileEdit}>Cancel</button>
                  <button className="primary" type="submit" disabled={savingProfile}>
                    {savingProfile ? 'Saving…' : 'Save changes'}
                  </button>
                </div>
              </form>
            )}

            <div className="password-settings">
              <button
                className="settings-text-button"
                type="button"
                onClick={() => {
                  setPwErr('');
                  setPasswordOpen((open) => !open);
                }}
              >
                {passwordOpen ? 'Close password form' : 'Change password'}
              </button>
              {pwMsg && <span className="success" role="status">{pwMsg}</span>}
              {passwordOpen && (
                <form className="settings-edit-form password-form" onSubmit={changePassword}>
                  <label>
                    Current password
                    <input type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} required />
                  </label>
                  <label>
                    New password
                    <input type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} required />
                  </label>
                  {pwErr && <p className="error settings-form-message" role="alert">{pwErr}</p>}
                  <div className="settings-form-actions">
                    <button className="primary" type="submit" disabled={savingPassword}>
                      {savingPassword ? 'Updating…' : 'Update password'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>

          <section className="settings-panel work-week-panel" id="settings-work-week">
            <div className="settings-panel-heading">
              <div>
                <h2>Working week &amp; reminders</h2>
                <p>Your work schedule is managed by HR.</p>
              </div>
            </div>
            <div className="schedule-days" aria-label="Working days">
              {WEEKDAYS.map((day, index) => {
                const isWorkingDay = workingDays.includes(index + 1);
                return (
                  <button
                    key={day}
                    className={`schedule-day${isWorkingDay ? ' selected' : ''}`}
                    type="button"
                    aria-pressed={isWorkingDay}
                    disabled
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <p className="schedule-note">
              {workingDays.length
                ? me.hoursPerDay === null
                  ? 'Your daily hours have not been set.'
                  : `${me.hoursPerDay} hours a day. Half day = ${me.hoursPerDay / 2} hours.`
                : 'Your working days and hours have not been set.'}
            </p>
            <div className="settings-preference-fields">
              <label>
                Remind me to submit
                <select disabled defaultValue="">
                  <option value="">Not configured</option>
                </select>
              </label>
              <label>
                Default project for new entries
                <select disabled defaultValue="">
                  <option value="">Not configured</option>
                </select>
              </label>
            </div>
            <p className="settings-unavailable-note">Reminder and default-project preferences aren’t available yet.</p>
          </section>

          <section className="settings-panel notification-panel" id="settings-notifications">
            <div className="settings-panel-heading">
              <h2>Notifications</h2>
              <span className="settings-coming-soon">Preferences not available yet</span>
            </div>
            <div className="notification-table-scroll">
              <table className="notification-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>In app</th>
                    <th>Email</th>
                    <th>Slack</th>
                  </tr>
                </thead>
                <tbody>
                  {NOTIFICATION_EVENTS.map((event) => (
                    <tr key={event}>
                      <td>{event}</td>
                      <td>—</td>
                      <td>—</td>
                      <td>—</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="settings-unavailable-note">Notification delivery preferences will appear here when they’re supported.</p>
          </section>

          <section className="settings-privacy-panel" id="settings-privacy">
            <div>
              <h2>Privacy &amp; connected sources</h2>
              <p>Connected activity sources and data controls aren’t available yet.</p>
            </div>
            <div className="privacy-actions">
              <button type="button" disabled title="Activity data controls aren’t available yet">My activity data</button>
              <button type="button" className="primary" disabled title="Source management isn’t available yet">Manage sources</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
