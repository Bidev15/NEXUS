import React from 'react';
export default function StatCard({ label, value, icon, accent }) {
  return (
    <div className="stat-card d-flex justify-content-between align-items-center">
      <div>
        <div className="label">{label}</div>
        <div className="value">{value ?? '—'}</div>
      </div>
      <i className={`bi ${icon} icon`} style={accent ? { color: accent } : undefined} />
    </div>
  );
}