import React, { useEffect, useMemo, useState } from 'react';
import { API, api, fmtDateTime, fmtTime, isoLocal } from '../api.js';
import { Modal, StatusBadge, ErrorAlert, Loading, Empty } from '../components.jsx';

const pad = (n) => String(n).padStart(2, '0');
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function Appointments({ can, notify }) {
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({ doctorId: '', status: '', patientText: '' });
  const [view, setView] = useState('calendar');
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState(null);
  const [avail, setAvail] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [a, d, p] = await Promise.all([
        api('GET', `${API.appointments}/api/appointments`),
        api('GET', `${API.appointments}/api/doctors`),
        api('GET', `${API.patients}/api/patients`).catch(() => []),
      ]);
      setAppointments(a); setDoctors(d); setPatients(p);
    } catch (e) { setError(e); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => appointments.filter((a) => {
    if (filters.doctorId && String(a.doctorId) !== filters.doctorId) return false;
    if (filters.status && a.status !== filters.status) return false;
    if (filters.patientText && !`${a.patientName} ${a.doctorName} ${a.reason || ''}`.toLowerCase().includes(filters.patientText.toLowerCase())) return false;
    return true;
  }), [appointments, filters]);

  const canManage = can('appointment.manage');
  const todayKey = dateKey(new Date());

  const cells = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Monday first
    const start = new Date(first); start.setDate(first.getDate() - offset);
    const out = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      out.push({ date: d, key: dateKey(d), inMonth: d.getMonth() === month.getMonth() });
    }
    return out;
  }, [month]);

  const openCreate = () => {
    setFormError(null); setAvail(null);
    const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0);
    setEditing({ patientId: '', doctorId: '', date: dateKey(d), time: '09:00', durationMinutes: 30, reason: '' });
  };

  const openEdit = (a) => {
    const d = new Date(a.dateTime);
    setFormError(null); setAvail(null);
    setEditing({
      id: a.id, patientId: String(a.patientId), doctorId: String(a.doctorId), date: dateKey(d),
      time: `${pad(d.getHours())}:${pad(d.getMinutes())}`, durationMinutes: a.durationMinutes, reason: a.reason || '',
    });
    setSelected(null);
  };

  const buildBody = (f) => ({
    patientId: Number(f.patientId), doctorId: Number(f.doctorId),
    dateTime: `${f.date}T${f.time}:00`, durationMinutes: Number(f.durationMinutes || 30), reason: f.reason || null,
  });

  const checkAvailability = async () => {
    setAvail(null); setFormError(null);
    try {
      const body = buildBody(editing);
      const res = await api('GET', `${API.appointments}/api/appointments/availability?doctorId=${body.doctorId}&dateTime=${encodeURIComponent(body.dateTime)}&durationMinutes=${body.durationMinutes}${editing.id ? `&excludeId=${editing.id}` : ''}`);
      setAvail(res.available ? { ok: true, text: 'Slot is available.' } : { ok: false, text: `Slot not available: conflict with appointment #${res.conflicts[0].id} at ${fmtDateTime(res.conflicts[0].dateTime)}.` });
    } catch (e) { setAvail({ ok: false, text: e.message }); }
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setFormError(null);
    try {
      const body = buildBody(editing);
      if (editing.id) {
        await api('PUT', `${API.appointments}/api/appointments/${editing.id}`, body);
        notify('Appointment updated');
      } else {
        await api('POST', `${API.appointments}/api/appointments`, body);
        notify('Appointment scheduled');
      }
      setEditing(null);
      load();
    } catch (err) { setFormError(err); }
    setSaving(false);
  };

  const action = async (a, path, label, method = 'POST') => {
    try {
      const res = await api(method, `${API.appointments}/api/appointments/${a.id}/${path}`);
      notify(label);
      setSelected(res);
      load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const remove = async (a) => {
    if (!window.confirm(`Cancel appointment #${a.id}?`)) return;
    try {
      await api('DELETE', `${API.appointments}/api/appointments/${a.id}`);
      notify('Appointment cancelled');
      setSelected(null);
      load();
    } catch (err) { notify(err.message, 'error'); }
  };

  return (
    <>
      <div className="card">
        <div className="toolbar">
          <select className="select" value={filters.doctorId} onChange={(e) => setFilters({ ...filters, doctorId: e.target.value })}>
            <option value="">All doctors</option>
            {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName} - {d.specialty}</option>)}
          </select>
          <select className="select" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="">All statuses</option>
            {['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input className="input" placeholder="Filter by patient..." value={filters.patientText}
            onChange={(e) => setFilters({ ...filters, patientText: e.target.value })} />
          <div className="spacer" />
          <div className="tabs" style={{ border: 0, margin: 0 }}>
            <button className={`tab ${view === 'calendar' ? 'active' : ''}`} onClick={() => setView('calendar')}>Calendar</button>
            <button className={`tab ${view === 'list' ? 'active' : ''}`} onClick={() => setView('list')}>List</button>
          </div>
          {canManage && <button className="btn" onClick={openCreate}>+ New appointment</button>}
        </div>
        <ErrorAlert error={error} />
        {loading ? <Loading /> : (
          view === 'calendar' ? (
            <>
              <div className="toolbar" style={{ justifyContent: 'space-between' }}>
                <button className="btn secondary sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>&larr; Previous</button>
                <strong>{MONTHS[month.getMonth()]} {month.getFullYear()}</strong>
                <button className="btn secondary sm" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>Next &rarr;</button>
              </div>
              <div className="calendar-head">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <div key={d}>{d}</div>)}</div>
              <div className="calendar">
                {cells.map((c) => {
                  const events = filtered.filter((a) => a.dateTime.slice(0, 10) === c.key);
                  return (
                    <div key={c.key} className={`cal-cell ${c.inMonth ? '' : 'other'} ${c.key === todayKey ? 'today' : ''}`}>
                      <div className="cal-day">{c.date.getDate()}</div>
                      {events.map((a) => (
                        <button key={a.id} className={`cal-event ${a.status}`} title={`${fmtTime(a.dateTime)} ${a.patientName} - ${a.doctorName} (${a.status})`}
                          onClick={() => setSelected(a)}>
                          {fmtTime(a.dateTime)} {a.patientName}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            filtered.length === 0 ? <Empty /> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>ID</th><th>Date &amp; time</th><th>Patient</th><th>Doctor</th><th>Duration</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filtered.map((a) => (
                      <tr key={a.id}>
                        <td className="muted">#{a.id}</td>
                        <td>{fmtDateTime(a.dateTime)}</td>
                        <td><strong>{a.patientName}</strong></td>
                        <td>{a.doctorName}</td>
                        <td>{a.durationMinutes} min</td>
                        <td>{a.reason || '-'}</td>
                        <td><StatusBadge value={a.status} /></td>
                        <td><div className="actions">
                          <button className="btn secondary sm" onClick={() => setSelected(a)}>Details</button>
                          {canManage && a.status !== 'CANCELLED' && a.status !== 'COMPLETED' && <button className="btn secondary sm" onClick={() => openEdit(a)}>Edit</button>}
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )
        )}
      </div>

      {editing && (
        <Modal title={editing.id ? `Edit appointment #${editing.id}` : 'Schedule a new appointment'} onClose={() => setEditing(null)}>
          <ErrorAlert error={formError} />
          {avail && <div className={`alert ${avail.ok ? 'success' : 'error'}`}>{avail.text}</div>}
          <form onSubmit={save}>
            <div className="form-grid">
              <div className="field">
                <label>Patient *</label>
                <select className="select" value={editing.patientId} onChange={(e) => setEditing({ ...editing, patientId: e.target.value })} required>
                  <option value="">-- Select a patient --</option>
                  {patients.filter((p) => p.active || String(p.id) === String(editing.patientId)).map((p) => (
                    <option key={p.id} value={p.id}>#{p.id} {p.firstName} {p.lastName}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Doctor *</label>
                <select className="select" value={editing.doctorId} onChange={(e) => setEditing({ ...editing, doctorId: e.target.value })} required>
                  <option value="">-- Select a doctor --</option>
                  {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName} - {d.specialty}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Date *</label>
                <input className="input" type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} required />
              </div>
              <div className="field">
                <label>Time *</label>
                <input className="input" type="time" value={editing.time} onChange={(e) => setEditing({ ...editing, time: e.target.value })} required />
              </div>
              <div className="field">
                <label>Duration (minutes) *</label>
                <input className="input" type="number" min="10" max="240" step="5" value={editing.durationMinutes}
                  onChange={(e) => setEditing({ ...editing, durationMinutes: e.target.value })} required />
              </div>
              <div className="field">
                <label>Reason</label>
                <input className="input" value={editing.reason} onChange={(e) => setEditing({ ...editing, reason: e.target.value })} placeholder="Reason for visit" />
              </div>
            </div>
            <div style={{ marginTop: 12 }}>
              <button type="button" className="btn secondary sm" onClick={checkAvailability}>Check availability</button>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : (editing.id ? 'Update appointment' : 'Schedule appointment')}</button>
            </div>
          </form>
        </Modal>
      )}

      {selected && (
        <Modal title={`Appointment #${selected.id}`} onClose={() => setSelected(null)}>
          <dl className="kv">
            <dt>Patient</dt><dd>{selected.patientName} (#{selected.patientId})</dd>
            <dt>Doctor</dt><dd>{selected.doctorName} - {selected.specialty}</dd>
            <dt>Date &amp; time</dt><dd>{fmtDateTime(selected.dateTime)} ({selected.durationMinutes} min)</dd>
            <dt>Reason</dt><dd>{selected.reason || '-'}</dd>
            <dt>Status</dt><dd><StatusBadge value={selected.status} /></dd>
            <dt>Created</dt><dd>{fmtDateTime(selected.createdAt)}</dd>
          </dl>
          <div className="modal-actions">
            {canManage && selected.status === 'SCHEDULED' && <button className="btn success sm" onClick={() => action(selected, 'confirm', 'Appointment confirmed')}>Confirm</button>}
            {canManage && (selected.status === 'SCHEDULED' || selected.status === 'CONFIRMED') && (
              <>
                <button className="btn secondary sm" onClick={() => openEdit(selected)}>Edit</button>
                <button className="btn secondary sm" onClick={() => action(selected, 'complete', 'Appointment completed')}>Mark completed</button>
                <button className="btn danger sm" onClick={() => remove(selected)}>Cancel appointment</button>
              </>
            )}
            <button className="btn secondary" onClick={() => setSelected(null)}>Close</button>
          </div>
        </Modal>
      )}
    </>
  );
}
