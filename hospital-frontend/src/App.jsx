import React, { useCallback, useState } from 'react';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Patients from './pages/Patients.jsx';
import Appointments from './pages/Appointments.jsx';
import Prescriptions from './pages/Prescriptions.jsx';
import Laboratory from './pages/Laboratory.jsx';
import Results from './pages/Results.jsx';
import { Toast, Icon } from './components.jsx';
import { ROLES, initials } from './auth.js';

const NAV = {
  dashboard: ['Dashboard', 'dashboard'],
  patients: ['Patients', 'patients'],
  appointments: ['Appointments', 'calendar'],
  prescriptions: ['Prescriptions', 'prescription'],
  laboratory: ['Laboratory', 'flask'],
  results: ['Laboratory results', 'results'],
};

const TITLES = {
  dashboard: ['Dashboard', 'Activity overview for your role'],
  patients: ['Patient management', 'Register, search and open patient records'],
  appointments: ['Appointment management', 'Calendar, availability and appointment status'],
  prescriptions: ['Prescription management', 'Prescriptions, medications and laboratory requests'],
  laboratory: ['Laboratory analyses', 'Requests, results and the laboratory system link'],
  results: ['Laboratory results', 'Validated and pending results'],
};

function readUser() {
  try { return JSON.parse(sessionStorage.getItem('hospital_user')); } catch { return null; }
}

export default function App() {
  const [user, setUser] = useState(readUser);
  const [page, setPage] = useState('dashboard');
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => setToast({ message, type }), []);
  const closeToast = useCallback(() => setToast(null), []);

  const login = (u) => {
    sessionStorage.setItem('hospital_user', JSON.stringify(u));
    setUser(u);
    setPage('dashboard');
    setToast({ message: `Welcome, ${u.name}`, type: 'success' });
  };

  const logout = () => {
    sessionStorage.removeItem('hospital_user');
    setUser(null);
    setPage('dashboard');
  };

  if (!user) return <Login onLogin={login} />;

  const role = user.role;
  const roleConf = ROLES[role];
  const can = (perm) => roleConf.perms.includes(perm);
  const [title, subtitle] = TITLES[page];
  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="layout" style={{ '--accent': roleConf.accent }}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M19 8h-5V3h-4v5H5v4h5v9h4v-9h5V8z" /></svg>
          </div>
          <div>
            <div className="brand-name">Systeme Hospitalier</div>
            <div className="brand-sub">Patients, visits, lab</div>
          </div>
        </div>
        <nav className="nav">
          {roleConf.nav.map((k) => (
            <button key={k} className={`nav-item ${page === k ? 'active' : ''}`} onClick={() => setPage(k)}>
              <span className="nav-icon"><Icon name={NAV[k][1]} size={17} /></span>{NAV[k][0]}
            </button>
          ))}
        </nav>
        <div className="user-card">
          <div className="avatar" style={{ background: roleConf.accent }}>{initials(user.name)}</div>
          <div className="user-meta">
            <div className="user-name">{user.name}</div>
            <div className="user-role">{roleConf.label}</div>
          </div>
          <button className="icon-btn" title="Sign out" onClick={logout}><Icon name="logout" size={17} /></button>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>{title}</h1>
            <div className="sub">{subtitle}</div>
          </div>
          <div className="topbar-right">
            <span className="date-chip"><Icon name="calendar" size={14} />{today}</span>
            <span className="role-pill" style={{ background: `${roleConf.accent}18`, color: roleConf.accent }}>{roleConf.label}</span>
          </div>
        </header>
        <main className="content" key={page}>
          {page === 'dashboard' && <Dashboard user={user} can={can} navigate={setPage} notify={notify} logout={logout} />}
          {page === 'patients' && <Patients role={role} can={can} notify={notify} />}
          {page === 'appointments' && <Appointments can={can} notify={notify} />}
          {page === 'prescriptions' && <Prescriptions can={can} notify={notify} />}
          {page === 'laboratory' && <Laboratory can={can} notify={notify} />}
          {page === 'results' && <Results />}
        </main>
      </div>
      <Toast toast={toast} onClose={closeToast} />
    </div>
  );
}
