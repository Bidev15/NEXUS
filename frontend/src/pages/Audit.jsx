import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import DataTable from '../components/DataTable.jsx';

export default function Audit() {
  const [logs, setLogs] = useState([]);
  const [err, setErr] = useState('');
  useEffect(() => {
    api.get('/audit').then((r) => setLogs(r.data)).catch((e) => setErr(e.response?.data?.error || e.message));
  }, []);
  const cols = [
    { key: 'timestamp', label: 'Timestamp', render: (r) => new Date(r.timestamp).toLocaleString() },
    { key: 'username', label: 'User' },
    { key: 'action', label: 'Action', render: (r) => <code>{r.action}</code> },
    { key: 'entity_type', label: 'Entity' },
    { key: 'entity_id', label: 'ID' },
    { key: 'details', label: 'Details' },
  ];
  return (
    <div>
      <h5>Audit History</h5>
      {err && <div className="alert alert-danger">{err}</div>}
      <div className="card">
        <DataTable columns={cols} rows={logs} empty="No audit entries." />
      </div>
    </div>
  );
}