import React from 'react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/api.js';
import DataTable from '../components/DataTable.jsx';

export default function Knowledge({ user }) {
  const [resources, setResources] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', category: 'General', content: '', client_scope: '', site_scope: '', equipment_scope: '', language_scope: 'en' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    api.get('/resources', { params: { search, status: statusFilter } })
      .then((r) => setResources(r.data))
      .catch((e) => setErr(e.response?.data?.error || e.message));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [search, statusFilter]);

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.post('/resources', {
        title: form.title, description: form.description, category: form.category,
        content: form.content,
        client_scope: form.client_scope || null,
        site_scope: form.site_scope || null,
        equipment_scope: form.equipment_scope || null,
        language_scope: form.language_scope,
      });
      setMsg(`Created resource #${r.data.id}`);
      setShowNew(false);
      setForm({ title: '', description: '', category: 'General', content: '', client_scope: '', site_scope: '', equipment_scope: '', language_scope: 'en' });
      load();
    } catch (e) {
      setErr(e.response?.data?.error || e.message);
    }
  };

  const canCreate = ['Employee', 'Partner Engineer', 'Specialist', 'Knowledge Steward', 'Administrator'].includes(user.role);

  const cols = [
    { key: 'title', label: 'Title', render: (r) => (
      <Link to={`/knowledge/${r.id}`} className="fw-semibold text-decoration-none">{r.title}</Link>
    )},
    { key: 'category', label: 'Category' },
    { key: 'owner', label: 'Owner' },
    { key: 'version_count', label: 'Versions' },
    { key: 'status', label: 'Status', render: (r) => (
      <span className={`badge badge-status bg-${r.status}`}>{r.status.replace('_', ' ')}</span>
    )},
    { key: 'created_at', label: 'Created', render: (r) => new Date(r.created_at).toLocaleDateString() },
  ];

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Knowledge Catalogue</h5>
        {canCreate && (
          <button className="btn btn-primary btn-sm" onClick={() => setShowNew(true)}>
            <i className="bi bi-plus-lg me-1" />New Resource
          </button>
        )}
      </div>
      {err && <div className="alert alert-danger">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card mb-3">
        <div className="card-body d-flex gap-2 flex-wrap">
          <input className="form-control" style={{ maxWidth: 320 }} placeholder="Search title, description, category…"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="form-select" style={{ maxWidth: 180 }} value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All statuses</option>
            {['draft', 'in_review', 'approved', 'published', 'rejected'].map((s) =>
              <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="card">
        <DataTable columns={cols} rows={resources} empty="No resources found." />
      </div>

      {showNew && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">New Knowledge Resource</h5>
                <button className="btn-close" onClick={() => setShowNew(false)} />
              </div>
              <form onSubmit={submit}>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-8">
                      <label className="form-label small">Title *</label>
                      <input className="form-control" required value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label small">Category</label>
                      <input className="form-control" value={form.category}
                        onChange={(e) => setForm({ ...form, category: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label small">Description</label>
                      <textarea className="form-control" rows={2} value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })} />
                    </div>
                    <div className="col-12">
                      <label className="form-label small">Content (version 1) *</label>
                      <textarea className="form-control" rows={5} required value={form.content}
                        onChange={(e) => setForm({ ...form, content: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Client scope</label>
                      <input className="form-control" value={form.client_scope}
                        onChange={(e) => setForm({ ...form, client_scope: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Site scope</label>
                      <input className="form-control" value={form.site_scope}
                        onChange={(e) => setForm({ ...form, site_scope: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Equipment scope</label>
                      <input className="form-control" value={form.equipment_scope}
                        onChange={(e) => setForm({ ...form, equipment_scope: e.target.value })} />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small">Language</label>
                      <input className="form-control" value={form.language_scope}
                        onChange={(e) => setForm({ ...form, language_scope: e.target.value })} />
                    </div>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowNew(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create Resource</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}