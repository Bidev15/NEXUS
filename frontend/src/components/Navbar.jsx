import React from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/knowledge': 'Knowledge Catalogue',
  '/contributions': 'My Contributions',
  '/reviews': 'Review Centre',
  '/specialists': 'Specialist Allocation',
  '/assignments': 'Assignments',
  '/inspections': 'Field Inspections',
  '/sync': 'Offline Synchronisation',
  '/audit': 'Audit History',
  '/reports': 'Reports',
  '/administration': 'Administration',
};

export default function Navbar({ user, onLogout }) {
  const loc = useLocation();
  const base = '/' + (loc.pathname.split('/')[1] || '');
  const title = TITLES[base] || 'Asterion Nexus';
  return (
    <header className="topbar">
      <div>
        <div className="small text-secondary">Asterion Nexus / {title}</div>
        <h5 className="mb-0">{title}</h5>
      </div>
      <div className="d-flex align-items-center gap-3">
        <span className="badge text-bg-light border">{user.role}</span>
        <button className="btn btn-sm btn-outline-secondary" onClick={onLogout}>
          <i className="bi bi-box-arrow-right me-1" />Logout
        </button>
      </div>
    </header>
  );
}