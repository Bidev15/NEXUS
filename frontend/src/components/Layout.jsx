import React from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Navbar from './Navbar.jsx';
import api from '../api/api.js';

export default function Layout({ user, setUser }) {
  const nav = useNavigate();
  const logout = async () => {
    try { await api.post('/logout'); } catch {}
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    nav('/login');
  };
  return (
    <div>
      <Sidebar user={user} />
      <div className="main-wrap">
        <Navbar user={user} onLogout={logout} />
        <div className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}