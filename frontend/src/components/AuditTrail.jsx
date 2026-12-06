import React, { useEffect, useState } from 'react';
import { api, dateTime } from '../api.js';

export default function AuditTrail({ id }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.audit(id).then(setRows).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error">{error}</p>;
  if (!rows) return <p className="hint">Loading…</p>;
  return (
    <ol className="audit">
      {rows.map((r) => (
        <li key={r.id}>
          <b>{r.action}</b> by {r.actor_name} · <span className="hint">{dateTime(r.created_at)}</span>
          {r.note && <div className="hint">“{r.note}”</div>}
        </li>
      ))}
    </ol>
  );
}
