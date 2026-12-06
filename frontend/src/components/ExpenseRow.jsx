import React, { useState } from 'react';
import { api, money, dateOnly } from '../api.js';
import AuditTrail from './AuditTrail.jsx';

export default function ExpenseRow({ e, isManager, onDecision }) {
  const [showAudit, setShowAudit] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function decide(decision) {
    setError('');
    setBusy(true);
    try {
      await api.decide(e.id, decision, note);
      onDecision(decision);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="expense">
      <div className="expense-head">
        <div>
          <strong>{e.title}</strong>
          <div className="hint">
            {isManager && `${e.employee_name} · `}{e.category} · {dateOnly(e.expense_date)}
          </div>
        </div>
        <div className="right">
          <div className="amount">{money(e.amount)}</div>
          <span className={`badge ${e.status}`}>{e.status}</span>
        </div>
      </div>

      {e.description && <p className="desc">{e.description}</p>}
      {e.status !== 'pending' && (
        <p className="hint">
          {e.status} by {e.decided_by_name}
          {e.decision_note && ` — “${e.decision_note}”`}
        </p>
      )}

      {isManager && e.status === 'pending' && (
        <div className="actions">
          <input
            placeholder="Note (required to reject)"
            value={note}
            maxLength={500}
            onChange={(ev) => setNote(ev.target.value)}
          />
          <button className="approve" disabled={busy} onClick={() => decide('approved')}>Approve</button>
          <button className="reject" disabled={busy} onClick={() => decide('rejected')}>Reject</button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      <button className="link" onClick={() => setShowAudit(!showAudit)}>
        {showAudit ? 'Hide' : 'Show'} audit trail
      </button>
      {showAudit && <AuditTrail id={e.id} />}
    </div>
  );
}
