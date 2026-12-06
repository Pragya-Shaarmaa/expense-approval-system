import React, { useState } from 'react';
import { api, setToken } from '../api.js';

const DEMOS = [
  { label: 'Employee', email: 'employee@demo.com' },
  { label: 'Employee 2', email: 'esha@demo.com' },
  { label: 'Manager', email: 'manager@demo.com' },
];

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('employee@demo.com');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { token, user } = await api.login(email, password);
      setToken(token);
      onLogin(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card login">
      <h1>Expense Approval</h1>
      <p className="hint">Sign in to submit or approve expenses.</p>
      <form onSubmit={submit}>
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <div className="demo">
        <span className="hint">Demo accounts (password123):</span>
        {DEMOS.map((d) => (
          <button key={d.email} type="button" className="chip" onClick={() => setEmail(d.email)}>
            {d.label}
          </button>
        ))}
      </div>
    </div>
  );
}
