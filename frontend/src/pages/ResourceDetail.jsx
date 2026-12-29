import React from 'react';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/api.js';

export default function ResourceDetail({ user }) {
  const { id } = useParams();
  const [r, setR] = useState(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [newContent, setNewContent] = useState('');
  const [showNewVersion, setShowNewVersion] = useState(false);

  const load = () => {
    api.get(`/resources/${id}`).then((res) => setR(res.data))
      .catch((e) => setErr(e.response?.data?.error || e.message));
  };
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [id]);

  if (err) return <div className="alert alert-danger">{err}</div>;
  if (!r) return <div>Loading…</div>;

  const canEdit = ['Employee', 'Partner Engineer', 'Specialist', 'Knowledge Steward', 'Administrator'].includes(user.role);
  const canReview = ['Independent Reviewer', 'Knowledge Steward', 'Administrator'].includes(user.role);
  const canPublish = ['Knowledge Steward', 'Administrator'].includes(user.role);
  const canManageContrib = ['Employee', 'Partner Engineer', 'Specialist', 'Knowledge Steward', 'Administrator'].includes(user.role);

  const submitForReview = async (vid) => {
    setMsg(''); setErr('');
    try { await api.post(`/versions/${vid}/submit`); setMsg('Submitted for review'); load(); }
    catch (e) { setErr(e.response?.data?.error || e.message); }
  };
  const review = async (vid, decision) => {
    setMsg(''); setErr('');
    const comment = window.prompt(`Comment for "${decision}"?`, '') || '';
    try { await api.post(`/versions/${vid}/review`, { decision, comment }); setMsg('Review recorded'); load(); }
    catch (e) { setErr(e.response?.data?.error || e.message); }
  };
  const publish = async (vid) => {
    setMsg(''); setErr('');
    try { await api.post(`/versions/${vid}/publish`); setMsg('Published'); load(); }
    catch (e) { setErr(e.response?.data?.error || e.message); }
  };
  const addVersion = async (e) => {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.post(`/resources/${id}/versions`, { content: newContent });
      setMsg('New version created (draft)');
      setNewContent(''); setShowNewVersion(false); load();
    } catch (e) { setErr(e.response?.data?.error || e.message); }
  };

  return (
    <div>
      <h5>{r.title}</h5>
      <div className="text-secondary small mb-3">
        Owned by {r.owner} · {r.category} · <span className={`badge badge-status bg-${r.status}`}>{r.status}</span>
      </div>
      {msg && <div className="alert alert-success py-2">{msg}</div>}
      {err && <div className="alert alert-danger py-2">{err}</div>}

      <div className="card mb-3">
        <div className="card-body">
          <h6>Description</h6>
          <p>{r.description || <span className="text-secondary">No description</span>}</p>
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-body">
          <h6>Versions</h6>
          {r.versions.length === 0 && <div className="text-secondary">No versions.</div>}
          {r.versions.map((v) => (
            <div key={v.id} className="border rounded p-3 mb-2">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <div>
                  <span className="fw-semibold">v{v.version_number}</span>{' '}
                  <span className={`badge badge-status bg-${v.status}`}>{v.status.replace('_', ' ')}</span>
                </div>
                <div className="small text-secondary">
                  Approvals: {v.approvals} / {v.review_required}
                </div>
              </div>
              <div className="small text-secondary mb-2">
                SHA-256: <code>{v.content_hash?.slice(0, 20)}…</code>{' '}
                Manifest: <code>{v.manifest?.manifest_hash?.slice(0, 12)}…</code>
              </div>
              <div className="small mb-2">
                Scopes: client={v.client_scope || '—'}, site={v.site_scope || '—'},
                equipment={v.equipment_scope || '—'}, lang={v.language_scope}
              </div>
              <pre className="bg-light p-2 rounded small mb-2" style={{ whiteSpace: 'pre-wrap' }}>{v.content}</pre>
              {v.reviews?.length > 0 && (
                <div className="small">
                  <b>Reviews:</b>
                  <ul className="mb-0">
                    {v.reviews.map((rv) => (
                      <li key={rv.id}>{rv.reviewer} – {rv.decision}{rv.comment ? `: ${rv.comment}` : ''}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-2 d-flex gap-2 flex-wrap">
                {v.status === 'draft' && canEdit && (
                  <button className="btn btn-sm btn-outline-primary" onClick={() => submitForReview(v.id)}>
                    Submit for Review
                  </button>
                )}
                {v.status === 'in_review' && canReview && (
                  <>
                    <button className="btn btn-sm btn-outline-success" onClick={() => review(v.id, 'approve')}>Approve</button>
                    <button className="btn btn-sm btn-outline-warning" onClick={() => review(v.id, 'request_changes')}>Request Changes</button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => review(v.id, 'reject')}>Reject</button>
                  </>
                )}
                {v.status === 'approved' && canPublish && (
                  <button className="btn btn-sm btn-success" onClick={() => publish(v.id)}>Publish</button>
                )}
              </div>
            </div>
          ))}
          {canEdit && (
            <button className="btn btn-sm btn-outline-secondary mt-2" onClick={() => setShowNewVersion(true)}>
              <i className="bi bi-plus-lg me-1" />Create New Version
            </button>
          )}
        </div>
      </div>

      <div className="card mb-3">
        <div className="card-body">
          <h6>Contributions & Rights</h6>
          <ul className="list-group list-group-flush">
            {r.contributions.map((c) => (
              <li key={c.id} className="list-group-item d-flex justify-content-between px-0">
                <span>{c.user} <span className="text-secondary small">({c.role})</span></span>
                <span>
                  <span className={`badge badge-status bg-${c.rights_status === 'active' ? 'published' : 'in_review'}`}>
                    {c.rights_status}
                  </span>
                  {c.rights_status === 'active' &&
                    (c.user_id === user.id || ['Administrator', 'Knowledge Steward'].includes(user.role)) && (
                      <button className="btn btn-sm btn-link p-0 ms-2"
                        onClick={async () => {
                          try { await api.post(`/contributions/${c.id}/withdraw`); load(); }
                          catch (e) { setErr(e.response?.data?.error || e.message); }
                        }}>Request withdrawal</button>
                    )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {showNewVersion && (
        <div className="modal d-block" style={{ background: 'rgba(0,0,0,.5)' }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Create New Version</h5>
                <button className="btn-close" onClick={() => setShowNewVersion(false)} />
              </div>
              <form onSubmit={addVersion}>
                <div className="modal-body">
                  <p className="small text-secondary">
                    Editing published content creates a new version automatically. Published
                    versions are immutable.
                  </p>
                  <textarea className="form-control" rows={8} required value={newContent}
                    onChange={(e) => setNewContent(e.target.value)} />
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-outline-secondary" onClick={() => setShowNewVersion(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Create Version</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}