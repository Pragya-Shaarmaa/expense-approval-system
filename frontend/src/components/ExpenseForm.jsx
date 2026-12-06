import React, { useState } from 'react';
import { api, CATEGORIES } from '../api.js';

const today = () => new Date().toISOString().slice(0, 10);
const empty = () => ({ title: '', category: CATEGORIES[0], amount: '', expenseDate: today(), description: '' });

export default function ExpenseForm({ onCreated }) {
  const [form, setForm] = useState(empty());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.create(form);
      setForm(empty());
      onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Submit an expense</h2>
      <label>Title
        <input value={form.title} onChange={set('title')} maxLength={120} required />
      </label>
      <div className="row">
        <label>Category
          <select value={form.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Amount (₹)
          <input type="number" min="0.01" step="0.01" value={form.amount} onChange={set('amount')} required />
        </label>
        <label>Date
          <input type="date" max={today()} value={form.expenseDate} onChange={set('expenseDate')} required />
        </label>
      </div>
      <label>Description (optional)
        <textarea rows={2} maxLength={1000} value={form.description} onChange={set('description')} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit expense'}</button>
    </form>
  );
}
