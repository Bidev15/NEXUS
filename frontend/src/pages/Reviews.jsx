import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import { Link } from 'react-router-dom';

export default function Reviews() {
  const [queue, setQueue] = useState([]);
  const [pendingPub, setPendingPub] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    api.get('/reviews/queue').then((r) => setQueue(r.data)).catch(() => {});
    api.get('/reviews/pending-publication').then((r) => setPendingPub(r.data)).catch(() => {});
  };
  useEffect(() => { load(); }, []);

  const review = async (vid, decision) => {
    setMsg(''); setErr('');
    const comment = window.prompt(`Comment for "${decision}"?`, '') || '';
    try { await api.post(`/versions/${vid}/review`, { decision, comment }); setMsg('Recorded'); load(); }
    catch (e) { setErr(e.response?.data?.error || e.message); }
  };
  const publish = async (vid) => {
    setMsg(''); setErr('');
    try { await api.post(`/versions/${vid}/publish`); setMsg('Published'); load(); }
    catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  return (
    <div>
      <h5>Review Centre</h5>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-4">
        <div className="card-body">
          <h6>Review Queue</h6>
          {queue.length === 0 && <div className="text-secondary small">No versions awaiting review.</div>}
          {queue.map((v) => (
            <div key={v.id} className="border rounded p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <Link to={`/knowledge/${v.resource_id}`} className="fw-semibold">
                    {v.resource_title}
                  </Link>{' '}
                  <span className="text-secondary small">v{v.version_number}</span>
                </div>
                <span className="badge badge-status bg-in_review">in review</span>
              </div>
              <div className="small text-secondary my-1">
                Owner: {v.resource_owner} · Approvals: {v.approvals}/{v.review_required}
              </div>
              {v.already_contributor && (
                <div className="alert alert-warning py-1 small mb-2">
                  You are a contributor — you cannot review your own work.
                </div>
              )}
              <div className="d-flex gap-2">
                <button className="btn btn-sm btn-outline-success" disabled={v.already_contributor}
                  onClick={() => review(v.id, 'approve')}>Approve</button>
                <button className="btn btn-sm btn-outline-warning" disabled={v.already_contributor}
                  onClick={() => review(v.id, 'request_changes')}>Request Changes</button>
                <button className="btn btn-sm btn-outline-danger" disabled={v.already_contributor}
                  onClick={() => review(v.id, 'reject')}>Reject</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h6>Awaiting Publication</h6>
          {pendingPub.length === 0 && <div className="text-secondary small">Nothing to publish.</div>}
          {pendingPub.map((v) => (
            <div key={v.id} className="border rounded p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center">
                <div>
                  <Link to={`/knowledge/${v.resource_id}`} className="fw-semibold">
                    {v.resource_title}
                  </Link>{' '}
                  <span className="text-secondary small">v{v.version_number}</span>
                </div>
                <span className="badge badge-status bg-approved">approved</span>
              </div>
              <div className="small mt-1">
                {v.publish_ok
                  ? <span className="text-success">Ready to publish</span>
                  : <span className="text-danger">{v.publish_message}</span>}
              </div>
              <button className="btn btn-sm btn-success mt-2" disabled={!v.publish_ok}
                onClick={() => publish(v.id)}>Publish</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}