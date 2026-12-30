import React, { useEffect, useState } from 'react';
import { API, api, fmtDate } from '../api.js';
import { Modal, StatusBadge, ErrorAlert, Loading, Empty } from '../components.jsx';

const emptyItem = () => ({ medicationName: '', dosage: '', frequency: '', durationDays: 7, instructions: '' });
const jsonDate = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

export default function Prescriptions({ can, notify }) {
  const [list, setList] = useState([]);
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [labReq, setLabReq] = useState(null); // {prescription, code, error}

  const load = async (query = q) => {
    setLoading(true); setError(null);
    try {
      const data = await api('GET', `${API.prescriptions}/api/prescriptions${query ? `?q=${encodeURIComponent(query)}` : ''}`);
      setList(data);
    } catch (e) { setError(e); }
    setLoading(false);
  };

  useEffect(() => {
    load('');
    api('GET', `${API.patients}/api/patients`).then(setPatients).catch(() => {});
    api('GET', `${API.appointments}/api/doctors`).then(setDoctors).catch(() => {});
    api('GET', `${API.laboratory}/api/analyses/catalog`).then(setCatalog).catch(() => {});
  }, []);

  const canManage = can('prescription.manage');

  const openCreate = () => {
    setFormError(null);
    setEditing({ patientId: '', doctorName: doctors[0] ? doctors[0].fullName : '', issuedAt: jsonDate(), notes: '', items: [{ ...emptyItem() }] });
  };

  const openEdit = (p) => {
    setFormError(null);
    setEditing({
      id: p.id, patientId: String(p.patientId), doctorName: p.doctorName, issuedAt: p.issuedAt, notes: p.notes || '',
      items: (p.items || []).map((i) => ({ medicationName: i.medicationName, dosage: i.dosage, frequency: i.frequency, durationDays: i.durationDays, instructions: i.instructions || '' })),
    });
  };

  const setItem = (idx, patch) => {
    const items = editing.items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setEditing({ ...editing, items });
  };

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setFormError(null);
    try {
      const body = {
        patientId: Number(editing.patientId), doctorName: editing.doctorName, issuedAt: editing.issuedAt, notes: editing.notes || null,
        items: editing.items.map((it) => ({ ...it, durationDays: Number(it.durationDays) })),
      };
      if (editing.id) {
        await api('PUT', `${API.prescriptions}/api/prescriptions/${editing.id}`, body);
        notify('Prescription updated');
      } else {
        await api('POST', `${API.prescriptions}/api/prescriptions`, body);
        notify('Prescription created');
      }
      setEditing(null); load();
    } catch (err) { setFormError(err); }
    setSaving(false);
  };

  const cancelPrescription = async (p) => {
    if (!window.confirm(`Cancel prescription #${p.id}?`)) return;
    try {
      await api('POST', `${API.prescriptions}/api/prescriptions/${p.id}/cancel`);
      notify('Prescription cancelled'); load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const deletePrescription = async (p) => {
    if (!window.confirm(`Delete prescription #${p.id} permanently?`)) return;
    try {
      await api('DELETE', `${API.prescriptions}/api/prescriptions/${p.id}`);
      notify('Prescription deleted'); setViewing(null); load();
    } catch (err) { notify(err.message, 'error'); }
  };

  const submitLabRequest = async (e) => {
    e.preventDefault(); setFormError(null);
    try {
      const res = await api('POST', `${API.prescriptions}/api/prescriptions/${labReq.prescription.id}/lab-requests`, { analysisCode: labReq.code });
      notify(`Laboratory analysis #${res.id} requested (legacy ref ${res.legacyRequestId})`);
      setLabReq(null);
      load();
    } catch (err) { setLabReq({ ...labReq, error: err }); }
  };

  return (
    <>
      <div className="card">
        <div className="toolbar">
          <input className="input" style={{ minWidth: 260 }} placeholder="Search by doctor or patient..." value={q}
            onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') load(q); }} />
          <button className="btn secondary" onClick={() => load(q)}>Search</button>
          <div className="spacer" />
          {canManage && <button className="btn" onClick={openCreate}>+ New prescription</button>}
        </div>
        <ErrorAlert error={error} />
        {loading ? <Loading /> : list.length === 0 ? <Empty /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Date</th><th>Patient</th><th>Doctor</th><th>Medications</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id}>
                    <td className="muted">#{p.id}</td>
                    <td>{fmtDate(p.issuedAt)}</td>
                    <td><strong>{p.patientName}</strong></td>
                    <td>{p.doctorName}</td>
                    <td>{p.items.length} item(s): {p.items.map((i) => i.medicationName).join(', ')}</td>
                    <td><StatusBadge value={p.status} /></td>
                    <td><div className="actions">
                      <button className="btn secondary sm" onClick={() => setViewing(p)}>View</button>
                      {canManage && p.status === 'ACTIVE' && <button className="btn secondary sm" onClick={() => openEdit(p)}>Edit</button>}
                      {p.status === 'ACTIVE' && <button className="btn success sm" onClick={() => { setFormError(null); setLabReq({ prescription: p, code: catalog[0]?.code || 'CBC', error: null }); }}>Request analysis</button>}
                      {canManage && p.status === 'ACTIVE' && <button className="btn danger sm" onClick={() => cancelPrescription(p)}>Cancel</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <Modal title={editing.id ? `Edit prescription #${editing.id}` : 'New prescription'} onClose={() => setEditing(null)} wide>
          <ErrorAlert error={formError} />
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
                {doctors.length > 0 ? (
                  <select className="select" value={editing.doctorName} onChange={(e) => setEditing({ ...editing, doctorName: e.target.value })} required>
                    <option value="">-- Select a doctor --</option>
                    {doctors.map((d) => <option key={d.id} value={d.fullName}>{d.fullName} - {d.specialty}</option>)}
                  </select>
                ) : (
                  <input className="input" value={editing.doctorName} onChange={(e) => setEditing({ ...editing, doctorName: e.target.value })} required placeholder="Doctor name" />
                )}
              </div>
              <div className="field">
                <label>Issue date *</label>
                <input className="input" type="date" value={editing.issuedAt} onChange={(e) => setEditing({ ...editing, issuedAt: e.target.value })} required />
              </div>
              <div className="field">
                <label>Notes</label>
                <input className="input" value={editing.notes} onChange={(e) => setEditing({ ...editing, notes: e.target.value })} />
              </div>
            </div>
            <h4 style={{ margin: '18px 0 8px' }}>Medications</h4>
            {editing.items.map((it, idx) => (
              <div className="item-row" key={idx}>
                <div className="field"><label>Medication *</label><input className="input sm" value={it.medicationName} onChange={(e) => setItem(idx, { medicationName: e.target.value })} required /></div>
                <div className="field"><label>Dosage *</label><input className="input sm" value={it.dosage} onChange={(e) => setItem(idx, { dosage: e.target.value })} required placeholder="1 tablet" /></div>
                <div className="field"><label>Frequency *</label><input className="input sm" value={it.frequency} onChange={(e) => setItem(idx, { frequency: e.target.value })} required placeholder="2 times per day" /></div>
                <div className="field"><label>Days *</label><input className="input sm" type="number" min="1" max="365" value={it.durationDays} onChange={(e) => setItem(idx, { durationDays: e.target.value })} required /></div>
                <div className="field"><label>Instructions</label><input className="input sm" value={it.instructions} onChange={(e) => setItem(idx, { instructions: e.target.value })} /></div>
                <button type="button" className="btn danger sm" disabled={editing.items.length === 1} title="Remove item"
                  onClick={() => setEditing({ ...editing, items: editing.items.filter((_, i) => i !== idx) })}>Remove</button>
              </div>
            ))}
            <button type="button" className="btn secondary sm" onClick={() => setEditing({ ...editing, items: [...editing.items, emptyItem()] })}>+ Add medication</button>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setEditing(null)}>Cancel</button>
              <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving...' : 'Save prescription'}</button>
            </div>
          </form>
        </Modal>
      )}

      {viewing && (
        <Modal title={`Prescription #${viewing.id}`} onClose={() => setViewing(null)} wide>
          <dl className="kv" style={{ marginBottom: 14 }}>
            <dt>Patient</dt><dd>{viewing.patientName} (#{viewing.patientId})</dd>
            <dt>Doctor</dt><dd>{viewing.doctorName}</dd>
            <dt>Issued</dt><dd>{fmtDate(viewing.issuedAt)}</dd>
            <dt>Status</dt><dd><StatusBadge value={viewing.status} /></dd>
            <dt>Notes</dt><dd>{viewing.notes || '-'}</dd>
          </dl>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Medication</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead>
              <tbody>
                {viewing.items.map((i) => (
                  <tr key={i.id}><td><strong>{i.medicationName}</strong></td><td>{i.dosage}</td><td>{i.frequency}</td><td>{i.durationDays} days</td><td>{i.instructions || '-'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="modal-actions">
            {can('prescription.manage') && <button className="btn danger sm" onClick={() => deletePrescription(viewing)}>Delete prescription</button>}
            <button className="btn secondary" onClick={() => setViewing(null)}>Close</button>
          </div>
        </Modal>
      )}

      {labReq && (
        <Modal title="Request a laboratory analysis" onClose={() => setLabReq(null)}>
          <p className="muted small" style={{ marginTop: 0 }}>
            Prescription #{labReq.prescription.id} - {labReq.prescription.patientName}. The request is sent to the laboratory
            and processed by the laboratory system.
          </p>
          <ErrorAlert error={labReq.error} />
          <form onSubmit={submitLabRequest}>
            <div className="field">
              <label>Analysis *</label>
              <select className="select" value={labReq.code} onChange={(e) => setLabReq({ ...labReq, code: e.target.value })} required>
                {catalog.length === 0 && <option value="CBC">CBC</option>}
                {catalog.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setLabReq(null)}>Cancel</button>
              <button type="submit" className="btn">Send request</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
