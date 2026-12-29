import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import StatCard from '../components/StatCard.jsx';
import { Link } from 'react-router-dom';

export default function Dashboard({ user }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/dashboard').then((r) => setData(r.data)).catch((e) => setErr(e.message));
  }, []);

  if (err) return <div className="alert alert-danger">{err}</div>;
  if (!data) return <div className="text-secondary">Loading…</div>;

  const cards = [];
  if ('total_resources' in data) cards.push({ label: 'Total Resources', value: data.total_resources, icon: 'bi-book' });
  if ('published_resources' in data) cards.push({ label: 'Published', value: data.published_resources, icon: 'bi-patch-check' });
  if ('pending_reviews' in data) cards.push({ label: 'Pending Reviews', value: data.pending_reviews, icon: 'bi-hourglass-split' });
  if ('active_specialists' in data) cards.push({ label: 'Available Specialists', value: data.active_specialists, icon: 'bi-people' });
  if ('active_assignments' in data) cards.push({ label: 'Open Assignments', value: data.active_assignments, icon: 'bi-clipboard' });
  if ('completed_inspections' in data) cards.push({ label: 'Inspections', value: data.completed_inspections, icon: 'bi-clipboard2-pulse' });
  if ('pending_sync' in data) cards.push({ label: 'Sync Conflicts', value: data.pending_sync, icon: 'bi-cloud-exclamation' });
  if ('my_queue' in data) cards.push({ label: 'My Review Queue', value: data.my_queue, icon: 'bi-check2-square' });
  if ('pending_publications' in data) cards.push({ label: 'Awaiting Publication', value: data.pending_publications, icon: 'bi-send' });
  if ('my_inspections' in data) cards.push({ label: 'My Inspections', value: data.my_inspections, icon: 'bi-clipboard2-pulse' });
  if ('my_assignments' in data) cards.push({ label: 'My Assignments', value: data.my_assignments, icon: 'bi-clipboard' });

  return (
    <div>
      <div className="mb-3 d-flex justify-content-between align-items-center">
        <div>
          <h5>Welcome, {user.full_name}</h5>
          <div className="small text-secondary">{user.role}</div>
        </div>
      </div>
      <div className="row g-3">
        {cards.map((c) => (
          <div className="col-sm-6 col-lg-3" key={c.label}>
            <StatCard {...c} />
          </div>
        ))}
      </div>

      <div className="row g-3 mt-4">
        <div className="col-lg-7">
          <div className="card">
            <div className="card-body">
              <h6 className="mb-3">Recent Knowledge Resources</h6>
              {data.recent_resources?.length ? (
                <ul className="list-group list-group-flush">
                  {data.recent_resources.map((r) => (
                    <li key={r.id} className="list-group-item px-0 d-flex justify-content-between">
                      <span>
                        <Link to={`/knowledge/${r.id}`} className="fw-semibold text-decoration-none">
                          {r.title}
                        </Link>
                        <div className="small text-secondary">by {r.owner} · {r.version_count} version(s)</div>
                      </span>
                      <span className={`badge badge-status bg-${r.status} align-self-center`}>
                        {r.status.replace('_', ' ')}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : <div className="text-secondary small">No resources yet.</div>}
            </div>
          </div>
        </div>
        <div className="col-lg-5">
          <div className="card">
            <div className="card-body">
              <h6 className="mb-3">Recent Activity</h6>
              {data.recent_audit?.length ? (
                <ul className="list-group list-group-flush small">
                  {data.recent_audit.map((a) => (
                    <li key={a.id} className="list-group-item px-0">
                      <div className="fw-semibold">{a.action.replace(/_/g, ' ')}</div>
                      <div className="text-secondary">{a.username} · {new Date(a.timestamp).toLocaleString()}</div>
                    </li>
                  ))}
                </ul>
              ) : <div className="text-secondary small">No activity yet.</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}