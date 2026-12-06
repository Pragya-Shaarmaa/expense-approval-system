import React, { useCallback, useEffect, useRef, useState } from 'react';
import StatsBar from './StatsBar.jsx';
import ExpenseForm from './ExpenseForm.jsx';
import ExpenseList from './ExpenseList.jsx';

export default function Dashboard({ user, onLogout }) {
  const isManager = user.role === 'manager';
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState('');
  const timer = useRef();

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), []);
  const notify = useCallback((msg) => {
    setToast(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(''), 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="container">
      <header>
        <h1>Expense Approval</h1>
        <div className="who">
          <span>{user.name}</span>
          <span className="badge role">{user.role}</span>
          <button className="link" onClick={onLogout}>Log out</button>
        </div>
      </header>

      <StatsBar refreshKey={refreshKey} />
      {!isManager && <ExpenseForm onCreated={() => { notify('Expense submitted'); refresh(); }} />}
      <ExpenseList
        isManager={isManager}
        refreshKey={refreshKey}
        onDecision={(d) => { notify(`Expense ${d}`); refresh(); }}
      />

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
