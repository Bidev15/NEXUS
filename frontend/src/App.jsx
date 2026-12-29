import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Knowledge from './pages/Knowledge.jsx';
import ResourceDetail from './pages/ResourceDetail.jsx';
import Contributions from './pages/Contributions.jsx';
import Reviews from './pages/Reviews.jsx';
import Specialists from './pages/Specialists.jsx';
import Assignments from './pages/Assignments.jsx';
import Inspections from './pages/Inspections.jsx';
import Synchronisation from './pages/Synchronisation.jsx';
import Audit from './pages/Audit.jsx';
import Reports from './pages/Reports.jsx';
import Administration from './pages/Administration.jsx';
import api, { getUser } from './api/api.js';

export default function App() {
  const [user, setUser] = useState(getUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (localStorage.getItem('token')) {
      api.get('/me')
        .then((r) => {
          setUser(r.data);
          localStorage.setItem('user', JSON.stringify(r.data));
        })
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  if (loading) return <div className="p-5 text-center">Loading Asterion Nexus…</div>;

  return (
    <Routes>
      <Route path="/login" element={<Login setUser={setUser} />} />
      <Route element={user ? <Layout user={user} setUser={setUser} /> : <Navigate to="/login" />}>
        <Route path="/" element={<Navigate to="/dashboard" />} />
        <Route path="/dashboard" element={<Dashboard user={user} />} />
        <Route path="/knowledge" element={<Knowledge user={user} />} />
        <Route path="/knowledge/:id" element={<ResourceDetail user={user} />} />
        <Route path="/contributions" element={<Contributions user={user} />} />
        <Route path="/reviews" element={<Reviews user={user} />} />
        <Route path="/specialists" element={<Specialists user={user} />} />
        <Route path="/assignments" element={<Assignments user={user} />} />
        <Route path="/inspections" element={<Inspections user={user} />} />
        <Route path="/sync" element={<Synchronisation user={user} />} />
        <Route path="/audit" element={<Audit user={user} />} />
        <Route path="/reports" element={<Reports user={user} />} />
        <Route path="/administration" element={<Administration user={user} />} />
      </Route>
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}