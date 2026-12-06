import React, { useEffect, useState } from 'react';
import { api, CATEGORIES } from '../api.js';
import ExpenseRow from './ExpenseRow.jsx';

export default function ExpenseList({ isManager, refreshKey, onDecision }) {
  const [status, setStatus] = useState(isManager ? 'pending' : '');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ data: [], total: 0, limit: 10 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.list({ status, category, page })
      .then((r) => { if (!cancelled) { setResult(r); setError(''); } })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [status, category, page, refreshKey]);

  const pages = Math.max(1, Math.ceil(result.total / result.limit));
  const onFilter = (setter) => (e) => { setter(e.target.value); setPage(1); };

  return (
    <div className="card">
      <div className="list-head">
        <h2>{isManager ? 'Team expenses' : 'My expenses'}</h2>
        <div className="filters">
          <select value={status} onChange={onFilter(setStatus)} aria-label="Status filter">
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <select value={category} onChange={onFilter(setCategory)} aria-label="Category filter">
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      {!loading && !error && result.data.length === 0 && <p className="hint">No expenses found.</p>}
      {result.data.map((e) => (
        <ExpenseRow key={e.id} e={e} isManager={isManager} onDecision={onDecision} />
      ))}

      {pages > 1 && (
        <div className="pager">
          <button className="link" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          <span className="hint">Page {page} of {pages}</span>
          <button className="link" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
    </div>
  );
}
