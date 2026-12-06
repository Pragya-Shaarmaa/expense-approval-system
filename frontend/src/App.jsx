import React, { useCallback, useEffect, useState } from 'react';
import { api, getToken, clearToken, setUnauthorizedHandler } from './api.js';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    if (!getToken()) { setReady(true); return; }
    api.me()
      .then(({ user }) => setUser(user))
      .catch(clearToken)
      .finally(() => setReady(true));
  }, [logout]);

  if (!ready) return <p className="center hint">Loading…</p>;
  return user ? <Dashboard user={user} onLogout={logout} /> : <Login onLogin={setUser} />;
}
