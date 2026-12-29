import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import StatCard from '../components/StatCard.jsx';

export default function Reports() {
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/reports/stats').then((r) => setStats(r.data))
      .catch((e) => setErr(e.response?.data?.error || e.message));
  }, []);

  if (err) return <div className="alert alert-danger">{err}</div>;
  if (!stats) return <div>Loading…</div>;

  const statusEntries = Object.entries(stats.resources_by_status || {});
  const maxStatus = Math.max(1, ...statusEntries.map(([, v]) => v));

  return (
    <div>
      <h5>Reports</h5>
      <div className="row g-3 mb-4">
        <div className="col-md-3"><StatCard label="Total Resources" value={stats.total_resources} icon="bi-book" /></div>
        <div className="col-md-3"><StatCard label="Published" value={stats.published_resources} icon="bi-patch-check" /></div>
        <div className="col-md-3"><StatCard label="Pending Reviews" value={stats.pending_reviews} icon="bi-hourglass-split" /></div>
        <div className="col-md-3"><StatCard label="Active Specialists" value={stats.active_specialists} icon="bi-people" /></div>
        <div className="col-md-3"><StatCard label="Open Assignments" value={stats.active_assignments} icon="bi-clipboard" /></div>
        <div className="col-md-3"><StatCard label="Inspections" value={stats.completed_inspections} icon="bi-clipboard2-pulse" /></div>
        <div className="col-md-3"><StatCard label="Sync Conflicts" value={stats.pending_synchronisations} icon="bi-cloud-exclamation" /></div>
        <div className="col-md-3"><StatCard label="Total Users" value={stats.total_users} icon="bi-person-badge" /></div>
      </div>

      <div className="card">
        <div className="card-body">
          <h6>Resources by Status</h6>
          {statusEntries.map(([k, v]) => (
            <div key={k} className="mb-2">
              <div className="d-flex justify-content-between small">
                <span>{k}</span><span>{v}</span>
              </div>
              <div className="progress" style={{ height: 14 }}>
                <div className={`progress-bar bg-${k}`}
                  style={{ width: `${(v / maxStatus) * 100}%`, minWidth: v ? '4px' : 0 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}