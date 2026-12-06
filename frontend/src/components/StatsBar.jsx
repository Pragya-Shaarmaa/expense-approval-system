import React, { useEffect, useState } from 'react';
import { api, money } from '../api.js';

const ITEMS = [
  ['pending', 'Pending'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
];

export default function StatsBar({ refreshKey }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.stats().then(setStats).catch(() => {});
  }, [refreshKey]);

  return (
    <div className="stats">
      {ITEMS.map(([key, label]) => (
        <div key={key} className={`stat ${key}`}>
          <div className="stat-label">{label}</div>
          <div className="stat-value">{stats ? stats[key].count : '–'}</div>
          <div className="hint">{stats ? money(stats[key].total) : ''}</div>
        </div>
      ))}
    </div>
  );
}
