import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import DataTable from '../components/DataTable.jsx';

export default function Assignments({ user }) {
  const [list, setList] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ title: '', project_id: 1, client_id: 1, required_skills: '', start_date: '', end_date: '' });
  const [selected, setSelected] = useState(null);   // assignment detail
  const [candidates, setCandidates] = useState([]);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => api.get('/assignments').then((r) => setList(r.data));
  useEffect(() => { load(); }, []);

  const isPM = ['Project Manager', 'Administrator'].includes(user.role);

  const create = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post('/assignments', { ...form, project_id: Number(form.project_id), client_id: Number(form.client_id) });
      setMsg('Assignment created'); setShowNew(false); load();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  const openDetail = async (a) => {
    setSelected(a); setErr(''); setMsg('');
    if (isPM) {
      try {
        const r = await api.get(`/assignments/${a.id}/candidates`);
        setCandidates(r.data);
      } catch (e) { setErr(e.response?.data?.error || e.message); }
    }
  };

  const reserve = async (specialist_id) => {
    setErr(''); setMsg('');
    try {
      await api.post(`/assignments/${selected.id}/reserve`, { specialist_id });
      setMsg('Specialist reserved'); load();
      openDetail(selected);
    } catch (e) {
      setErr((e.response?.data?.error || e.message) + (e.response?.data?.checks ?
        ' — ' + e.response.data.checks.map((c) => `${c.criterion}:${c.passed ? 'PASS' : 'FAIL'}`).join(', ') : ''));
    }
  };

  const replace = async (old_reservation_id) => {
    const newId = window.prompt('New specialist ID to replace with?');
    if (!newId) return;
    setErr(''); setMsg('');
    try {
      await api.post(`/assignments/${selected.id}/replace`,
        { old_reservation_id, new_specialist_id: Number(newId) });
      setMsg('Replacement successful'); load(); openDetail(selected);
    } catch (e) {
      setErr((e.response?.data?.error || e.message));
    }
  };

  const cols = [
    { key: 'title', label: 'Title' },
    { key: 'required_skills', label: 'Required Skills' },
    { key: 'start_date', label: 'Start' },
    { key: 'end_date', label: 'End' },
    { key: 'status', label: 'Status', render: (r) => (
      <span className={`badge badge-status bg-${r.status === 'open' ? 'in_review' : 'published'}`}>{r.status}</span>
    )},
    { key: 'actions', label: '', render: (r) => (
      <button className="btn btn-sm btn-outline-primary" onClick={() => openDetail(r)}>View</button>
    )},
  ];

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h5 className="mb-0">Assignments</h5>
        {isPM && (
          <button className="btn btn-sm btn-primary" onClick={() => setShowNew(true)}>
            <i className="bi bi-plus-lg me-1" />New Assignment
          </button>
        )}
      </div>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-3">
        <DataTable columns={cols} rows={list} empty="No assignments." />
      </div>

      {selected && (
        <div className="card">
          <div className="card-body">
            <div className="d-flex justify-content-between">
              <h6>{selected.title}</h6>
              <button className="btn btn-sm btn-outline-secondary" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div className="small text-secondary mb-3">
              Project {selected.project_id} · Client {selected.client_id} ·
              {selected.start_date} → {selected.end_date} ·
              Skills: {selected.required_skills}
            </div>

            <h6>Reservations</h6>
            {selected.reservations?.length ? (
              <ul className="list-group mb-3">
                {selected.reservations.map((r) => (
                  <li key={r.id} className="list-group-item d-flex justify-content-between">
                    <span>
                      #{r.id} – {r.specialist} ({r.status}) {r.start_date} → {r.end_date}
                    </span>
                    {isPM && r.status === 'confirmed' && (
                      <button className="btn btn-sm btn-outline-warning" onClick={() => replace(r.id)}>
                        Request Replacement
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : <div className="text-secondary small mb-3">No reservations yet.</div>}

            {isPM && (
              <>
                <h6>Candidate Specialists (Suitability Checks)</h6>
                {candidates.map((c) => (
                  <div key={c.id} className="border rounded p-3 mb-2">
                    <div className="d-flex justify-content-between">
                      <div>
                        <b>{c.name}</b>{' '}
                        <span className="text-secondary small">({c.specialty})</span>
                      </div>
                      <div>
                        <span className={`badge ${c.suitable ? 'text-bg-success' : 'text-bg-danger'}`}>
                          {c.suitable ? 'Suitable' : 'Not suitable'}
                        </span>{' '}
                        <button className="btn btn-sm btn-primary ms-2" disabled={!c.suitable}
                          onClick={() => reserve(c.id)}>Reserve</button>
                      </div>
                    </div>
                    <div className="small mt-2">
                      <div>
                        Skills match: {c.skills_match
                          ? <span className="check-pass">PASS</span>
                          : <span className="check-fail">FAIL</span>}
                      </div>
                      {c.checks.map((ck) => (
                        <div key={ck.criterion}>
                          {ck.criterion}:{' '}
                          <span className={ck.passed ? 'check-pass' : 'check-fail'}>
                            {ck.passed ? 'PASS' : 'FAIL'}
                          </span>{' '}
                          <span className="text-secondary">— {ck.detail}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {showNew && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">New Assignment Request</h5>
                <button className="btn-close" onClick={() => setShowNew(false)} />
              </div>
              <form onSubmit={create}>
                <div className="modal-body">
                  <div className="mb-2">
                    <label className="form-label small">Title *</label>
                    <input className="form-control" required value={form.title}
                      onChange={(e) => setForm({ ...form, title: e.target.value })} />
                  </div>
                  <div className="row g-2">
                    <div className="col-md-6 mb-2">
                      <label className="form-label small">Project ID</label>
                      <input type="number" className="form-control" value={form.project_id}
                        onChange={(e) => setForm({ ...form, project_id: e.target.value })} />
                    </div>
                    <div className="col-md-6 mb-2">
                      <label className="form-label small">Client ID</label>
                      <input type="number" className="form-control" value={form.client_id}
                        onChange={(e) => setForm({ ...form, client_id: e.target.value })} />
                    </div>
                    <div className="col-12 mb-2">
                      <label className="form-label small">Required skills (comma separated)</label>
                      <input className="form-control" value={form.required_skills}
                        onChange={(e) => setForm({ ...form, required_skills: e.target.value })} />
                    </div>
                    <div className="col-md-6 mb-2">
                      <label className="form-label small">Start date</label>
                      <input type="date" className="form-control" required value={form.start_date}
                        onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
                    </div>
                    <div className="col-md-6 mb-2">
                      <label className="form-label small">End date</label>
                      <input type="date" className="form-control" required value={form.end_date}
                        onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
                    </div>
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