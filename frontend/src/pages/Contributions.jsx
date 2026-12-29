import React from 'react';
import { useEffect, useState } from 'react';
import api from '../api/api.js';
import { Link } from 'react-router-dom';
import DataTable from '../components/DataTable.jsx';

export default function Contributions({ user }) {
  const [resources, setResources] = useState([]);
  useEffect(() => {
    api.get('/resources').then((r) => {
      setResources(r.data.filter((x) => x.owner_id === user.id || true));
    });
  }, [user.id]);

  const cols = [
    { key: 'title', label: 'Resource', render: (r) => (
      <Link to={`/knowledge/${r.id}`}>{r.title}</Link>
    )},
    { key: 'owner', label: 'Owner', render: (r) => r.owner_id === user.id ? 'Me' : r.owner },
    { key: 'status', label: 'Status', render: (r) => (
      <span className={`badge badge-status bg-${r.status}`}>{r.status.replace('_', ' ')}</span>
    )},
    { key: 'version_count', label: 'Versions' },
  ];

  return (
    <div>
      <h5>My Contributions</h5>
      <p className="text-secondary small">
        Resources you own or have contributed to. Click a resource to manage versions and rights.
      </p>
      <div className="card">
        <DataTable columns={cols} rows={resources} empty="No contributions yet." />
      </div>
    </div>
  );
}