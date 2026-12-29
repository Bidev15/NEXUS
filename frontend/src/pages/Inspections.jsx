import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import SignaturePad from '../components/SignaturePad.jsx';
import { saveOffline } from '../offline/idb.js';
import DataTable from '../components/DataTable.jsx';

export default function Inspections({ user }) {
  const [inspections, setInspections] = useState([]);
  const [versions, setVersions] = useState([]);
  const [form, setForm] = useState({
    project_id: 1, resource_version_id: '', observations: '', findings: '',
  });
  const [signature, setSignature] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const load = () => api.get('/inspections').then((r) => setInspections(r.data));
  useEffect(() => {
    load();
    api.get('/resources').then((r) => {
      // gather published versions
      const pubResources = r.data.filter((x) => x.latest_version?.status === 'published');
      setVersions(pubResources.map((x) => ({
        id: x.latest_version.id,
        title: x.title,
        version_number: x.latest_version.version_number,
      })));
    });
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setMsg('');
    const uuid = (crypto.randomUUID && crypto.randomUUID()) || `uuid-${Date.now()}-${Math.random()}`;
    const payload = {
      uuid, project_id: Number(form.project_id),
      resource_version_id: form.resource_version_id ? Number(form.resource_version_id) : null,
      observations: form.observations, findings: form.findings,
      signature_data: signature, revision: 1,
    };
    if (!navigator.onLine) {
      await saveOffline(payload);
      setMsg(`Offline — saved locally with UUID ${uuid.slice(0, 8)}…`);
      setForm({ project_id: 1, resource_version_id: '', observations: '', findings: '' });
      setSignature(''); return;
    }
    try {
      const r = await api.post('/inspections', payload);
      setMsg(`Saved (status: ${r.data.status})`);
      setForm({ project_id: 1, resource_version_id: '', observations: '', findings: '' });
      setSignature('');
      load();
    } catch (e) {
      // fall back to offline queue
      await saveOffline(payload);
      setMsg('Network error — saved to offline queue');
    }
  };

  const cols = [
    { key: 'uuid', label: 'UUID', render: (r) => <code>{r.uuid.slice(0, 8)}…</code> },
    { key: 'project_id', label: 'Project' },
    { key: 'engineer', label: 'Engineer' },
    { key: 'observations', label: 'Observations', render: (r) => (r.observations || '').slice(0, 50) },
    { key: 'revision', label: 'Rev' },
    { key: 'status', label: 'Status' },
    { key: 'synced_at', label: 'Synced', render: (r) => r.synced_at ? new Date(r.synced_at).toLocaleString() : 'pending' },
  ];

  return (
    <div>
      <h5>Field Inspections</h5>
      <div className={`alert ${online ? 'alert-success' : 'alert-warning'} py-2`}>
        <i className={`bi ${online ? 'bi-wifi' : 'bi-wifi-off'} me-1`} />
        {online ? 'Online — submissions sync immediately.' : 'Offline — submissions saved locally and will sync later.'}
      </div>
      {msg && <div className="alert alert-info py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-4">
        <div className="card-body">
          <h6>New Inspection</h6>
          <form onSubmit={submit}>
            <div className="row g-3">
              <div className="col-md-3">
                <label className="form-label small">Project ID</label>
                <input type="number" className="form-control" value={form.project_id}
                  onChange={(e) => setForm({ ...form, project_id: e.target.value })} />
              </div>
              <div className="col-md-9">
                <label className="form-label small">Approved Guidance Version Used</label>
                <select className="form-select" value={form.resource_version_id}
                  onChange={(e) => setForm({ ...form, resource_version_id: e.target.value })}>
                  <option value="">— none —</option>
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>{v.title} (v{v.version_number})</option>
                  ))}
                </select>
              </div>
              <div className="col-12">
                <label className="form-label small">Observations</label>
                <textarea className="form-control" rows={2} value={form.observations}
                  onChange={(e) => setForm({ ...form, observations: e.target.value })} />
              </div>
              <div className="col-12">
                <label className="form-label small">Findings</label>
                <textarea className="form-control" rows={2} value={form.findings}
                  onChange={(e) => setForm({ ...form, findings: e.target.value })} />
              </div>
              <div className="col-12">
                <label className="form-label small">Signature</label>
                <SignaturePad onChange={setSignature} />
              </div>
            </div>
            <button className="btn btn-primary mt-3" type="submit">
              <i className="bi bi-check2-circle me-1" />Submit Inspection
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h6>Inspection History</h6>
          <DataTable columns={cols} rows={inspections} empty="No inspections yet." />
        </div>
      </div>
    </div>
  );
}