import React, { useState } from 'react';
import { USERS, ROLES, authenticate, registerAccount, initials } from '../auth.js';
import { Icon } from '../components.jsx';

const ROLE_ICONS = { ADMIN: 'shield', RECEPTIONIST: 'calendar', DOCTOR: 'heart', LAB_TECHNICIAN: 'flask' };

export default function Login({ onLogin }) {
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('RECEPTIONIST');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const switchMode = (m) => { setMode(m); setError(''); setInfo(''); };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (mode === 'signup') {
      const res = registerAccount({ name, email, password, role });
      if (res.error) { setError(res.error); return; }
      setBusy(true);
      setTimeout(() => {
        setBusy(false);
        onLogin(res.user);
      }, 300);
      return;
    }
    setBusy(true);
    const user = authenticate(email, password);
    setTimeout(() => {
      setBusy(false);
      if (!user) { setError('Invalid email or password. Create an account or use a demo account below.'); return; }
      onLogin(user);
    }, 250);
  };

  const fill = (u) => { setEmail(u.email); setPassword(u.password); setError(''); };

  return (
    <div className="login-page">
      <div className="login-art">
        <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
        <div className="login-brand">
          <div className="brand-logo lg">
            <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M19 8h-5V3h-4v5H5v4h5v9h4v-9h5V8z" /></svg>
          </div>
          <div>
            <div className="login-brand-name">Hospital Manager</div>
            <div className="login-brand-sub">Patients, appointments, prescriptions, laboratory</div>
          </div>
        </div>
        <div className="login-art-text">
          <h1>Your hospital,<br />all in one place.</h1>
          <p>Register patients, plan visits, write prescriptions and follow laboratory results. Each staff member sees the workspace for their job.</p>
          <div className="login-chips">
            <span><i className="pulse-dot" />Patients</span>
            <span><i className="pulse-dot" />Appointments</span>
            <span><i className="pulse-dot" />Prescriptions</span>
            <span><i className="pulse-dot" />Laboratory</span>
            <span><i className="pulse-dot amber" />Lab results</span>
          </div>
        </div>
        <svg className="login-ecg" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
          <polyline points="0,60 120,60 140,60 150,30 160,90 170,10 182,100 194,48 204,60 320,60 340,60 350,34 360,86 370,20 382,96 394,46 404,60 600,60" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="ecg-line" />
        </svg>
        <div className="login-foot">ESSTHS - 3eme annee Licence Informatique - 2026-2027</div>
      </div>

      <div className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="auth-switch">
            <button type="button" className={mode === 'signin' ? 'active' : ''} onClick={() => switchMode('signin')}>Sign in</button>
            <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>Create account</button>
          </div>
          <h2>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h2>
          <p className="muted">{mode === 'signin' ? 'Sign in to open your workspace.' : 'Choose your role, then fill your details.'}</p>

          {error && <div className="alert error">{error}</div>}
          {info && <div className="alert success">{info}</div>}

          {mode === 'signup' && (
            <>
              <div className="field">
                <label>Full name</label>
                <div className="input-icon">
                  <Icon name="patients" size={16} />
                  <input className="input" value={name} placeholder="First name and last name" autoComplete="name"
                    onChange={(e) => setName(e.target.value)} required />
                </div>
              </div>
              <div className="field">
                <label>Role</label>
                <div className="role-picker">
                  {Object.entries(ROLES).map(([k, v]) => (
                    <button type="button" key={k} className={`role-option ${role === k ? 'active' : ''}`} style={{ '--accent': v.accent }}
                      onClick={() => setRole(k)}>
                      <Icon name={ROLE_ICONS[k]} size={17} />
                      <span>{v.label}</span>
                    </button>
                  ))}
                </div>
                <div className="role-hint" style={{ '--accent': ROLES[role].accent }}>{ROLES[role].desc}</div>
              </div>
            </>
          )}

          <div className="field">
            <label>Email</label>
            <div className="input-icon">
              <Icon name="patients" size={16} />
              <input className="input" type="email" value={email} placeholder="name@hospital.tn" autoComplete="username"
                onChange={(e) => setEmail(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <label>Password</label>
            <div className="input-icon">
              <Icon name="lock" size={16} />
              <input className="input" type={show ? 'text' : 'password'} value={password} placeholder="Password (6 characters minimum)" autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'signup' ? 6 : undefined} />
              <button type="button" className="link-btn" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </div>
          <button type="submit" className="btn btn-block lg" disabled={busy}>
            {busy ? <><span className="spinner light" /> Please wait...</> : mode === 'signin' ? <>Sign in <Icon name="arrow" size={16} /></> : <>Create account <Icon name="arrow" size={16} /></>}
          </button>

          {mode === 'signin' ? (
            <>
              <div className="demo-title">Demo accounts - click to fill</div>
              <div className="demo-grid">
                {USERS.map((u) => (
                  <button type="button" key={u.email} className="demo-account" style={{ '--accent': ROLES[u.role].accent }} onClick={() => fill(u)}>
                    <span className="avatar sm" style={{ background: ROLES[u.role].accent }}>{initials(u.name)}</span>
                    <span className="demo-text">
                      <strong>{ROLES[u.role].label}</strong>
                      <small>{u.email} / {u.password}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="auth-note">Your account is saved in this browser. After creating it you go directly to your role workspace.</div>
          )}
        </form>
      </div>
    </div>
  );
}
