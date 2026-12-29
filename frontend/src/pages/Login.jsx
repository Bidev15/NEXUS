import React from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/api.js';

export default function Login({ setUser }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const nav = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const r = await api.post('/login', { username, password });
      localStorage.setItem('token', r.data.token);
      localStorage.setItem('user', JSON.stringify(r.data.user));
      setUser(r.data.user);
      nav('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="text-center mb-4">
          <i className="bi bi-hexagon-fill text-primary" style={{ fontSize: '2.5rem' }} />
          <h4 className="mt-2">Asterion Nexus</h4>
          <p className="text-secondary small mb-0">Engineering Knowledge & Inspection Platform</p>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <div className="mb-3">
          <label className="form-label small">Username</label>
          <input className="form-control" value={username}
            onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="mb-3">
          <label className="form-label small">Password</label>
          <input type="password" className="form-control" value={password}
            onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn btn-primary w-100" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign In'}
        </button>
        <div className="mt-3 small text-secondary">
          <div><b>Demo accounts:</b></div>
          <div>admin / admin123 · manager / manager123</div>
          <div>steward / steward123 · reviewer / reviewer123</div>
          <div>employee / employee123 · specialist / specialist123</div>
          <div>field / field123 · auditor / auditor123 · management / management123</div>
        </div>
      </form>
    </div>
  );
}