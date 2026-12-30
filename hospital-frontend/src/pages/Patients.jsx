import React, { useEffect, useState } from 'react';
import { API, api, fmtDate, fmtDateTime } from '../api.js';
import { Modal, StatusBadge, ErrorAlert, Loading, Empty } from '../components.jsx';

const EMPTY = { firstName: '', lastName: '', dateOfBirth: '', gender: 'MALE', phone: '', email: '', address: '' };

export default function Patients({ role, can, notify }) {
  const [patients, setPatients] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null | {id?, ...fields}
  const [formError, setFormError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async (query = q) => {
    setLoading(true);
    setError(null);
    try {
      const data = await api('GET', `${API.patients}/api/patients${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      setPatients(data);
    } catch (e) { setError(e); }
    setLoading(false);
  };

  useEffect(() => { load(''); }, []);

  const openCreate = () => { setFormError(null); setEditing({ ...EMPTY }); };
  const openEdit = (p) => {
    setFormError(null);
    setEditing({
      id: p.id, firstName: p.firstName, lastName: p.lastName, dateOfBirth: p.dateOfBirth, gender: p.gender,
      phone: p.phone || '', email: p.email || '', address: p.address || '',
    });
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const body = { ...editing };
      delete body.id;
      if (editing.id) {
        await api('PUT', `${API.patients}/api/patients/${editing.id}`, body);
        notify('Patient updated');
      } else {
        await api('POST', `${API.patients}/api/patients`, body);
        notify('Patient registered');
      }
      setEditing(null);
      load();
    } catch (err) {
      setFormError(err);
    }
    setSaving(false);
  };

  const deactivate = async (p) => {
    if (!window.confirm(`Deactivate patient ${p.firstName} ${p.lastName}?`)) return;
    try {
      await api('DELETE', `${API.patients}/api/patients/${p.id}`);
      notify('Patient deactivated');
      load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const reactivate = async (p) => {
    try {
      await api('POST', `${API.patients}/api/patients/${p.id}/reactivate`);
      notify('Patient reactivated');
      load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const canEdit = can('patient.edit');

  return (
    <>
      <div className="card">
        <div className="toolbar">
          <input className="input" style={{ minWidth: 260 }} placeholder="Search by name, email, phone..."
            value={q} onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') load(q); }} />
          <button className="btn secondary" onClick={() => load(q)}>Search</button>
          <button className="btn secondary" onClick={() => { setQ(''); load(''); }}>Reset</button>
          <div className="spacer" />
          {canEdit && <button className="btn" onClick={openCreate}>+ Register patient</button>}
        </div>
        <ErrorAlert error={error} />
        {loading ? <Loading /> : patients.length === 0 ? <Empty /> : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Patient</th><th>Date of birth</th><th>Gender</th><th>Phone</th><th>Email</th><th>Status</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id}>
                    <td className="muted">#{p.id}</td>
                    <td><strong>{p.firstName} {p.lastName}</strong></td>
                    <td>{fmtDate(p.dateOfBirth)}</td>
                    <td>{p.gender}</td>
                    <td>{p.phone || '-'}</td>
                    <td>{p.email || '-'}</td>
                    <td><span className={`badge ${p.active ? 'green' : 'grey'}`}>{p.active ? 'ACTIVE' : 'INACTIVE'}</span></td>
                    <td>
                      <div className="actions">
                        <button className="btn secondary sm" onClick={() => setDetail(p)}>Record</button>
                        {canEdit && <button className="btn secondary sm" onClick={() => openEdit(p)}>Edit</button>}
                        {canEdit && (p.active
                          ? <button className="btn danger sm" onClick={() => deactivate(p)}>Deactivate</button>
                          : <button className="btn success sm" onClick={() => reactivate(p)}>Reactivate</button>)}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={editing.id ? `Edit patient #${editing.id}` : 'Register a new patient'} onClose={() => setEditing(null)}>
          <ErrorAlert error={formError} />
          <form onSubmit={save}>
            <div className="form-grid">
              <div className="field">
                <label>First name *</label>
                <input className="input" value={editing.firstName} onChange={(e) => setEditing({ ...editing, firstName: e.target.value })} required />
              </div>
              <div className="field">
                <label>Last name *</label>
                <input className="input" value={editing.lastName} onChange={(e) => setEditing({ ...editing, lastName: e.target.value })} required />
              </div>
              <div className="field">
                <label>Date of birth *</label>
                <input className="input" type="date" value={editing.dateOfBirth} onChange={(e) => setEditing({ ...editing, dateOfBirth: e.target.value })} required />
              </div>
              <div className="field">
                <label>Gender *</label>
                <select className="select" value={editing.gender} onChange={(e) => setEditing({ ...editing, gender: e.target.value })}>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div className="field">
                <label>Phone</label>
                <input className="input" value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} />
              </div>
              <div className="field">
                <label>Email</label>
                <input className="input" type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} />
              </div>
              <div className="field full">
                <label>Address</label>
                <input className="input" value={editing.address} onChange={(e) => setEditing({ ...editing, address: e.target.value })} />
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : 'Save patient'}</button>
            </div>
          </form>
        </Modal>
      )}

      {detail && <PatientRecord patient={detail} role={role} onClose={() => setDetail(null)} />}
    </>
  );
}

function PatientRecord({ patient, onClose }) {
  const [tab, setTab] = useState('info');
  const [data, setData] = useState({ appointments: null, prescriptions: null, analyses: null, errors: {} });

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const errors = {};
      let appointments = null, prescriptions = null, analyses = null;
      try { appointments = await api('GET', `${API.appointments}/api/appointments?patientId=${patient.id}`); } catch (e) { errors.appointments = e.message; }
      try { prescriptions = await api('GET', `${API.prescriptions}/api/prescriptions?patientId=${patient.id}`); } catch (e) { errors.prescriptions = e.message; }
      try { analyses = await api('GET', `${API.laboratory}/api/analyses?patientId=${patient.id}`); } catch (e) { errors.analyses = e.message; }
      if (!cancelled) setData({ appointments, prescriptions, analyses, errors });
    };
    run();
    return () => { cancelled = true; };
  }, [patient.id]);

  return (
    <Modal title={`Patient record: ${patient.firstName} ${patient.lastName} (#${patient.id})`} onClose={onClose} wide>
      <div className="tabs">
        {[['info', 'Patient details'], ['appointments', 'Appointments'], ['prescriptions', 'Prescriptions'], ['analyses', 'Laboratory history']].map(([k, label]) => (
          <button key={k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>
      {tab === 'info' && (
        <dl className="kv">
          <dt>Full name</dt><dd>{patient.firstName} {patient.lastName}</dd>
          <dt>Date of birth</dt><dd>{fmtDate(patient.dateOfBirth)}</dd>
          <dt>Gender</dt><dd>{patient.gender}</dd>
          <dt>Phone</dt><dd>{patient.phone || '-'}</dd>
          <dt>Email</dt><dd>{patient.email || '-'}</dd>
          <dt>Address</dt><dd>{patient.address || '-'}</dd>
          <dt>Status</dt><dd><span className={`badge ${patient.active ? 'green' : 'grey'}`}>{patient.active ? 'ACTIVE' : 'INACTIVE'}</span></dd>
          <dt>Registered on</dt><dd>{fmtDateTime(patient.createdAt)}</dd>
        </dl>
      )}
      {tab === 'appointments' && (
        <TabTable loading={!data.appointments && !data.errors.appointments} error={data.errors.appointments}
          rows={data.appointments} cols={['Date', 'Doctor', 'Specialty', 'Status']}
          render={(a) => [fmtDateTime(a.dateTime), a.doctorName, a.specialty, <StatusBadge value={a.status} />]} />
      )}
      {tab === 'prescriptions' && (
        <TabTable loading={!data.prescriptions && !data.errors.prescriptions} error={data.errors.prescriptions}
          rows={data.prescriptions} cols={['Date', 'Doctor', 'Medications', 'Status']}
          render={(p) => [fmtDate(p.issuedAt), p.doctorName, (p.items || []).map((i) => i.medicationName).join(', ') || '-', <StatusBadge value={p.status} />]} />
      )}
      {tab === 'analyses' && (
        <TabTable loading={!data.analyses && !data.errors.analyses} error={data.errors.analyses}
          rows={data.analyses} cols={['Analysis', 'Requested', 'Legacy ref', 'Result', 'Status']}
          render={(a) => [a.analysisName, fmtDate(a.createdAt), a.legacyRequestId || '-', a.resultValue ? `${a.resultValue} ${a.resultUnit || ''}` : '-', <StatusBadge value={a.status} />]} />
      )}
      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose}>Close</button>
      </div>
    </Modal>
  );
}

function TabTable({ loading, error, rows, cols, render }) {
  if (loading) return <Loading />;
  if (error) return <div className="alert error">{error}</div>;
  if (!rows || rows.length === 0) return <Empty />;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r.id ?? i}>{render(r).map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
