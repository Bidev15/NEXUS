import React from 'react';
import { NavLink } from 'react-router-dom';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2', roles: null },
  { to: '/knowledge', label: 'Knowledge Catalogue', icon: 'bi-book', roles: null },
  { to: '/contributions', label: 'My Contributions', icon: 'bi-pencil-square',
    roles: ['Employee', 'Partner Engineer', 'Specialist', 'Knowledge Steward'] },
  { to: '/reviews', label: 'Review Centre', icon: 'bi-check2-square',
    roles: ['Independent Reviewer', 'Knowledge Steward'] },
  { to: '/specialists', label: 'Specialist Allocation', icon: 'bi-people',
    roles: ['Project Manager', 'Administrator', 'Management', 'Client Representative'] },
  { to: '/assignments', label: 'Assignments', icon: 'bi-clipboard-check',
    roles: ['Project Manager', 'Administrator', 'Specialist', 'Management'] },
  { to: '/inspections', label: 'Field Inspections', icon: 'bi-clipboard2-pulse',
    roles: ['Field Engineer', 'Administrator', 'Project Manager'] },
  { to: '/sync', label: 'Offline Synchronisation', icon: 'bi-cloud-arrow-up',
    roles: ['Field Engineer', 'Administrator'] },
  { to: '/audit', label: 'Audit History', icon: 'bi-journal-text',
    roles: ['Administrator', 'Auditor', 'Management'] },
  { to: '/reports', label: 'Reports', icon: 'bi-bar-chart',
    roles: ['Administrator', 'Management', 'Auditor'] },
  { to: '/administration', label: 'Administration', icon: 'bi-gear',
    roles: ['Administrator'] },
];

export default function Sidebar({ user }) {
  const visible = NAV.filter((n) => !n.roles || n.roles.includes(user.role) ||
    user.role === 'Administrator');
  return (
    <aside className="sidebar">
      <div className="brand">
        <i className="bi bi-hexagon-fill me-2" />Asterion Nexus
      </div>
      <nav className="nav flex-column mt-2">
        {visible.map((n) => (
          <NavLink key={n.to} to={n.to} className={({ isActive }) =>
            'nav-link d-flex align-items-center gap-2' + (isActive ? ' active' : '')}>
            <i className={`bi ${n.icon}`} />
            <span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="mt-4 px-3 small text-secondary">
        <div>Signed in as</div>
        <div className="text-white">{user.full_name}</div>
        <div className="text-info">{user.role}</div>
      </div>
    </aside>
  );
}