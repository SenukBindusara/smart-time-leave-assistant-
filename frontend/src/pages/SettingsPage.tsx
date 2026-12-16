import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api';

interface Me {
  email: string;
  name: string;
  phone: string | null;
  employmentType: string;
  hoursPerDay: number;
  roles: string[];
}

// TIME-63..66 open settings, TIME-67..70 view details,
// TIME-71..74 update permitted details, TIME-75..78 change password
export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  useEffect(() => {
    api<Me>('/me').then((m) => {
      setMe(m);
      setName(m.name);
      setPhone(m.phone ?? '');
    });
  }, []);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      await api.patch('/me', { name, phone: phone.trim() === '' ? null : phone });
      setProfileMsg('Saved. Sign out and in again to see the new name in the top bar.');
    } catch (err) {
      setProfileErr((err as Error).message);
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      await api.post('/me/change-password', { currentPassword: current, newPassword: next });
      setPwMsg('Password changed.');
      setCurrent('');
      setNext('');
    } catch (err) {
      setPwErr((err as Error).message);
    }
  }

  if (!me) return <p>Loading…</p>;

  return (
    <div>
      <h1>Settings</h1>

      <div className="card">
        <h2>My details</h2>
        <p>
          <strong>Email:</strong> {me.email}
          <br />
          <strong>Roles:</strong> {me.roles.join(', ')}
          <br />
          <strong>Employment:</strong> {me.employmentType}, {me.hoursPerDay} h per day
        </p>
        <p className="hint">Email, roles and schedule are managed by HR.</p>
      </div>

      <form className="card form" onSubmit={saveProfile}>
        <h2>Edit details</h2>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Phone
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+94 77 123 4567" />
        </label>
        {profileErr && <p className="error">{profileErr}</p>}
        {profileMsg && <p className="success">{profileMsg}</p>}
        <button type="submit" className="primary">
          Save details
        </button>
      </form>

      <form className="card form" onSubmit={changePassword}>
        <h2>Change password</h2>
        <label>
          Current password
          <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </label>
        <label>
          New password
          <input type="password" value={next} onChange={(e) => setNext(e.target.value)} required />
        </label>
        {pwErr && <p className="error">{pwErr}</p>}
        {pwMsg && <p className="success">{pwMsg}</p>}
        <button type="submit" className="primary">
          Change password
        </button>
      </form>
    </div>
  );
}