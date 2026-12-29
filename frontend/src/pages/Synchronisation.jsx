import React from 'react';
import { useEffect, useState } from 'react';
import { getAllOffline, deleteOffline } from '../offline/idb.js';
import api from '../api/api.js';

export default function Synchronisation() {
  const [pending, setPending] = useState([]);
  const [conflicts, setConflicts] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const loadPending = async () => setPending(await getAllOffline());
  const loadConflicts = () => api.get('/conflicts').then((r) => setConflicts(r.data)).catch(() => {});

  useEffect(() => { loadPending(); loadConflicts(); }, []);

  const syncAll = async () => {
    setBusy(true); setMsg(''); setErr('');
    let created = 0, duplicates = 0, conflicts = 0;
    for (const item of pending) {
      try {
        const r = await api.post('/inspections', item);
        if (r.data.status === 'created') created++;
        else if (r.data.status === 'duplicate') duplicates++;
        else if (r.data.status === 'conflict') conflicts++;
        await deleteOffline(item.uuid);
      } catch (e) {
        setErr(`Failed to sync ${item.uuid.slice(0, 8)}: ${e.message}`);
      }
    }
    setMsg(`Sync complete — created ${created}, duplicates ${duplicates}, conflicts ${conflicts}`);
    await loadPending(); loadConflicts(); setBusy(false);
  };

  const resolve = async (cid) => {
    const res = window.prompt('Resolution note', 'manual reconciliation');
    if (!res) return;
    try {
      await api.post(`/conflicts/${cid}/resolve`, { resolution: res });
      loadConflicts();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  return (
    <div>
      <h5>Offline Synchronisation</h5>
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div className="text-secondary small">
          Pending queue: <b>{pending.length}</b>
        </div>
        <button className="btn btn-sm btn-primary" disabled={busy || pending.length === 0} onClick={syncAll}>
          <i className="bi bi-cloud-arrow-up me-1" />Sync All Now
        </button>
      </div>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-4">
        <div className="card-body">
          <h6>Pending Offline Submissions</h6>
          {pending.length === 0 && <div className="text-secondary small">Nothing pending.</div>}
          {pending.map((p) => (
            <div key={p.uuid} className="border rounded p-2 mb-2 small">
              <div className="fw-semibold">UUID {p.uuid}</div>
              <div>Project {p.project_id} · Observations: {(p.observations || '').slice(0, 40)}…</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h6>Conflict Cases</h6>
          {conflicts.length === 0 && <div className="text-secondary small">No conflicts.</div>}
          {conflicts.map((c) => (
            <div key={c.id} className="border rounded p-2 mb-2 small">
              <div className="d-flex justify-content-between">
                <div>
                  <b>Conflict #{c.id}</b> for uuid {c.inspection_uuid}<br />
                  Status: {c.status}
                  {c.resolution && <div>Resolution: {c.resolution}</div>}
                </div>
                {c.status === 'open' && (
                  <button className="btn btn-sm btn-outline-success" onClick={() => resolve(c.id)}>
                    Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}