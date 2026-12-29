import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import DataTable from '../components/DataTable.jsx';

export default function Specialists({ user }) {
  const [list, setList] = useState([]);
  const [users, setUsers] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ user_id: '', specialty: '', skills: '', experience_years: 0, client_accepted: false });
  const [cert, setCert] = useState({ specialist_id: '', name: '', expiry_date: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get('/specialists').then((r) => setList(r.data));
  useEffect(() => {
    load();
    if (user.role === 'Administrator') api.get('/users').then((r) => setUsers(r.data)).catch(() => {});
  }, [user.role]);

  const submitSpecialist = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/specialists', { ...form, user_id: Number(form.user_id), experience_years: Number(form.experience_years) });
      setMsg('Specialist created'); setShowNew(false); load();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };
  const submitCert = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post(`/specialists/${cert.specialist_id}/certifications`,
        { name: cert.name, expiry_date: cert.expiry_date });
      setMsg('Certification added'); setCert({ specialist_id: '', name: '', expiry_date: '' }); load();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  const isPM = ['Project Manager', 'Administrator'].includes(user.role);
  const cols = [
    { key: 'name', label: 'Name' },
    { key: 'specialty', label: 'Specialty' },
    { key: 'skills', label: 'Skills' },
    { key: 'availability', label: 'Availability', render: (r) => (
      <span className={`badge badge-status bg-${r.availability === 'available' ? 'published' : 'in_review'}`}>{r.availability}</span>
    )},
    { key: 'client_accepted', label: 'Client Accepted', render: (r) => r.client_accepted ? 'Yes' : 'No' },
    { key: 'certifications', label: 'Certifications',
      render: (r) => r.certifications.length === 0 ? '—' : r.certifications.map((c) =>
        `${c.name} (exp ${c.expiry_date})`).join('; ') },
  ];

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Specialists</h5>
        {isPM && (
          <button className="btn btn-sm btn-primary" onClick={() => setShowNew(true)}>
            <i className="bi bi-plus-lg me-1" />New Specialist
          </button>
        )}
      </div>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-3">
        <DataTable columns={cols} rows={list} empty="No specialists." />
      </div>

      {isPM && (
        <div className="card">
          <div className="card-body">
            <h6>Add Certification</h6>
            <form onSubmit={submitCert} className="row g-2">
              <div className="col-md-4">
                <select className="form-select" required value={cert.specialist_id}
                  onChange={(e) => setCert({ ...cert, specialist_id: e.target.value })}>
                  <option value="">Select specialist…</option>
                  {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="col-md-4">
                <input className="form-control" placeholder="Certification name" required
                  value={cert.name} onChange={(e) => setCert({ ...cert, name: e.target.value })} />
              </div>
              <div className="col-md-3">
                <input type="date" className="form-control" required value={cert.expiry_date}
                  onChange={(e) => setCert({ ...cert, expiry_date: e.target.value })} />
              </div>
              <div className="col-md-1">
                <button className="btn btn-primary w-100">Add</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showNew && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">New Specialist</h5>
                <button className="btn-close" onClick={() => setShowNew(false)} />
              </div>
              <form onSubmit={submitSpecialist}>
                <div className="modal-body">
                  <div className="mb-2">
                    <label className="form-label small">User</label>
                    <select className="form-select" required value={form.user_id}
                      onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
                      <option value="">Select user…</option>
                      {users.filter((u) => u.role === 'Specialist').map((u) =>
                        <option key={u.id} value={u.id}>{u.full_name} ({u.username})</option>)}
                    </select>
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Specialty</label>
                    <input className="form-control" value={form.specialty}
                      onChange={(e) => setForm({ ...form, specialty: e.target.value })} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Skills (comma separated)</label>
                    <input className="form-control" value={form.skills}
                      onChange={(e) => setForm({ ...form, skills: e.target.value })} />
                  </div>
                  <div className="row">
                    <div className="col-md-6 mb-2">
                      <label className="form-label small">Experience (years)</label>
                      <input type="number" className="form-control" value={form.experience_years}
                        onChange={(e) => setForm({ ...form, experience_years: e.target.value })} />
                    </div>
                    <div className="col-md-6 mb-2 d-flex align-items-end">
                      <div className="form-check">
                        <input type="checkbox" className="form-check-input" id="ca"
                          checked={form.client_accepted}
                          onChange={(e) => setForm({ ...form, client_accepted: e.target.checked })} />
                        <label className="form-check-label small" htmlFor="ca">Client accepted</label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowNew(false)}>Cancel</button>
                  <button className="btn btn-primary" type="submit">Create</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}