import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import DataTable from '../components/DataTable.jsx';

const ROLES = [
  'Employee', 'Partner Engineer', 'Project Manager', 'Field Engineer', 'Specialist',
  'Client Representative', 'Knowledge Steward', 'Independent Reviewer',
  'Administrator', 'Auditor', 'Management',
];

export default function Administration() {
  const [users, setUsers] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ username: '', password: '', full_name: '', email: '', role: 'Employee' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get('/users').then((r) => setUsers(r.data));
  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/users', form);
      setMsg('User created'); setShowNew(false);
      setForm({ username: '', password: '', full_name: '', email: '', role: 'Employee' });
      load();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  const cols = [
    { key: 'username', label: 'Username' },
    { key: 'full_name', label: 'Full Name' },
    { key: 'role', label: 'Role', render: (r) => <span className="badge text-bg-light border">{r.role}</span> },
    { key: 'email', label: 'Email' },
  ];

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Administration</h5>
        <button className="btn btn-sm btn-primary" onClick={() => setShowNew(true)}>
          <i className="bi bi-plus-lg me-1" />New User
        </button>
      </div>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card">
        <DataTable columns={cols} rows={users} empty="No users." />
      </div>

      {showNew && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">New User</h5>
                <button className="btn-close" onClick={() => setShowNew(false)} />
              </div>
              <form onSubmit={create}>
                <div className="modal-body">
                  <div className="mb-2">
                    <label className="form-label small">Username *</label>
                    <input className="form-control" required value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Password *</label>
                    <input className="form-control" required value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Full name</label>
                    <input className="form-control" value={form.full_name}
                      onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Email</label>
                    <input className="form-control" value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Role *</label>
                    <select className="form-select" required value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}>
                      {ROLES.map((r) => <option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowNew(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}