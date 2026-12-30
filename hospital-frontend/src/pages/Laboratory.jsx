import React, { useEffect, useState } from 'react';
import { API, api, fmtDateTime } from '../api.js';
import { Modal, StatusBadge, ErrorAlert, Loading, Empty } from '../components.jsx';

const STATUSES = ['', 'REQUESTED', 'IN_PROGRESS', 'COMPLETED', 'VALIDATED', 'CANCELLED'];

export default function Laboratory({ can, notify }) {
  const [analyses, setAnalyses] = useState([]);
  const [patients, setPatients] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [status, setStatus] = useState('');
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(null);
  const [formError, setFormError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [banner, setBanner] = useState(null);

  const load = async (st = status) => {
    setLoading(true); setError(null);
    try {
      const data = await api('GET', `${API.laboratory}/api/analyses${st ? `?status=${st}` : ''}`);
      setAnalyses(data);
    } catch (e) { setError(e); }
    setLoading(false);
  };

  useEffect(() => {
    load('');
    api('GET', `${API.patients}/api/patients`).then(setPatients).catch(() => {});
    api('GET', `${API.prescriptions}/api/prescriptions`).then(setPrescriptions).catch(() => {});
    api('GET', `${API.laboratory}/api/analyses/catalog`).then(setCatalog).catch(() => {});
  }, []);

  const canRequest = can('lab.request');
  const canProcess = can('lab.process');
  const canValidate = can('lab.validate');

  const visible = analyses.filter((a) => !text || `${a.patientName} ${a.analysisName} ${a.analysisCode} ${a.legacyRequestId || ''}`.toLowerCase().includes(text.toLowerCase()));

  const openCreate = () => {
    setFormError(null);
    setCreating({ patientId: '', prescriptionId: '', analysisCode: catalog[0]?.code || 'CBC' });
  };

  const createAnalysis = async (e) => {
    e.preventDefault(); setFormError(null);
    try {
      const body = {
        patientId: Number(creating.patientId),
        prescriptionId: creating.prescriptionId ? Number(creating.prescriptionId) : null,
        analysisCode: creating.analysisCode,
      };
      const res = await api('POST', `${API.laboratory}/api/analyses`, body);
      notify(`Analysis #${res.id} requested. Laboratory reference: ${res.legacyRequestId}`);
      setCreating(null); load();
    } catch (err) { setFormError(err); }
  };

  const runAction = async (a, action, label) => {
    setBusyId(a.id); setBanner(null);
    try {
      const res = await api('POST', `${API.laboratory}/api/analyses/${a.id}/${action}${action === 'validate' ? '' : ''}`, action === 'validate' ? { validatedBy: 'Dr Sami Khelifi' } : undefined);
      notify(label);
      if (viewing && viewing.id === a.id) setViewing(res);
      load();
    } catch (err) {
      if (err.status === 409 && action === 'fetch-result') {
        setBanner({ type: 'info', text: `Analysis #${a.id}: the legacy laboratory analyser is still processing the sample. Try again in a few seconds.` });
      } else {
        notify(err.message, 'error');
      }
      load();
    }
    setBusyId(null);
  };

  const cancelAnalysis = async (a) => {
    if (!window.confirm(`Cancel analysis #${a.id}?`)) return;
    try {
      await api('POST', `${API.laboratory}/api/analyses/${a.id}/cancel`);
      notify('Analysis cancelled'); setViewing(null); load();
    } catch (err) { notify(err.message, 'error'); }
  };

  return (
    <>
      <div className="card">
        <div className="toolbar">
          <select className="select" value={status} onChange={(e) => { setStatus(e.target.value); load(e.target.value); }}>
            {STATUSES.map((s) => <option key={s} value={s}>{s || 'All statuses'}</option>)}
          </select>
          <input className="input" placeholder="Filter by patient or analysis..." value={text} onChange={(e) => setText(e.target.value)} />
          <button className="btn secondary" onClick={() => load(status)}>Refresh</button>
          <div className="spacer" />
          {canRequest && <button className="btn" onClick={openCreate}>+ Request analysis</button>}
        </div>
        {banner && <div className={`alert ${banner.type}`}>{banner.text}</div>}
        <ErrorAlert error={error} />
        {loading ? <Loading /> : visible.length === 0 ? <Empty /> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Analysis</th><th>Patient</th><th>Requested by</th><th>Laboratory ref</th><th>Result</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {visible.map((a) => (
                  <tr key={a.id}>
                    <td className="muted">#{a.id}</td>
                    <td><strong>{a.analysisName}</strong><div className="small muted">{a.analysisCode}{a.prescriptionId ? ` - prescription #${a.prescriptionId}` : ''}</div></td>
                    <td>{a.patientName}</td>
                    <td>{a.requestedBy || '-'}</td>
                    <td className="small">{a.legacyRequestId || '-'}<div className="muted">{a.legacyStatus || ''}</div></td>
                    <td>{a.resultValue ? <span><strong>{a.resultValue}</strong> <span className="small muted">{a.resultUnit}</span><div className="small muted">{a.referenceRange}</div></span> : <span className="muted">-</span>}</td>
                    <td><StatusBadge value={a.status} /></td>
                    <td><div className="actions">
                      {canProcess && a.status === 'REQUESTED' && <button className="btn sm" disabled={busyId === a.id} onClick={() => runAction(a, 'start', 'Analysis started (IN PROGRESS)')}>Start</button>}
                      {canProcess && a.status === 'IN_PROGRESS' && <button className="btn sm" disabled={busyId === a.id} onClick={() => runAction(a, 'fetch-result', 'Result received from the legacy system')}>Fetch result</button>}
                      {canValidate && a.status === 'COMPLETED' && <button className="btn success sm" disabled={busyId === a.id} onClick={() => runAction(a, 'validate', 'Result validated')}>Validate</button>}
                      <button className="btn secondary sm" onClick={() => setViewing(a)}>Details</button>
                      {(canProcess || canValidate) && (a.status === 'REQUESTED' || a.status === 'IN_PROGRESS') && <button className="btn danger sm" onClick={() => cancelAnalysis(a)}>Cancel</button>}
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {creating && (
        <Modal title="Request a laboratory analysis" onClose={() => setCreating(null)}>
          <p className="muted small" style={{ marginTop: 0 }}>The request is saved, then sent to the laboratory system. If the laboratory system does not answer, the request is cancelled automatically.</p>
          <ErrorAlert error={formError} />
          <form onSubmit={createAnalysis}>
            <div className="form-grid">
              <div className="field">
                <label>Patient *</label>
                <select className="select" value={creating.patientId} onChange={(e) => setCreating({ ...creating, patientId: e.target.value })} required>
                  <option value="">-- Select a patient --</option>
                  {patients.filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>#{p.id} {p.firstName} {p.lastName}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Prescription (optional)</label>
                <select className="select" value={creating.prescriptionId} onChange={(e) => setCreating({ ...creating, prescriptionId: e.target.value })}>
                  <option value="">-- None --</option>
                  {prescriptions.map((p) => <option key={p.id} value={p.id}>#{p.id} {p.patientName} - {p.doctorName}</option>)}
                </select>
              </div>
              <div className="field full">
                <label>Analysis *</label>
                <select className="select" value={creating.analysisCode} onChange={(e) => setCreating({ ...creating, analysisCode: e.target.value })} required>
                  {catalog.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.name}</option>)}
                </select>
              </div>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn secondary" onClick={() => setCreating(null)}>Cancel</button>
              <button type="submit" className="btn">Send request to laboratory</button>
            </div>
          </form>
        </Modal>
      )}

      {viewing && (
        <Modal title={`Analysis #${viewing.id} - ${viewing.analysisName}`} onClose={() => setViewing(null)}>
          <dl className="kv">
            <dt>Patient</dt><dd>{viewing.patientName} (#{viewing.patientId})</dd>
            <dt>Prescription</dt><dd>{viewing.prescriptionId ? `#${viewing.prescriptionId}` : '-'}</dd>
            <dt>Requested by</dt><dd>{viewing.requestedBy || '-'}</dd>
            <dt>Requested at</dt><dd>{fmtDateTime(viewing.createdAt)}</dd>
            <dt>Legacy request id</dt><dd>{viewing.legacyRequestId || '-'}</dd>
            <dt>Legacy status</dt><dd>{viewing.legacyStatus || '-'}</dd>
            <dt>Status</dt><dd><StatusBadge value={viewing.status} /></dd>
            <dt>Result</dt><dd>{viewing.resultValue ? <strong>{viewing.resultValue} {viewing.resultUnit}</strong> : '-'}</dd>
            <dt>Reference range</dt><dd>{viewing.referenceRange || '-'}</dd>
            <dt>Interpretation</dt><dd>{viewing.interpretation || '-'}</dd>
            <dt>Result date</dt><dd>{viewing.resultAt ? fmtDateTime(viewing.resultAt) : '-'}</dd>
            <dt>Validated by</dt><dd>{viewing.validatedBy ? `${viewing.validatedBy} (${fmtDateTime(viewing.validatedAt)})` : '-'}</dd>
            <dt>Notes</dt><dd>{viewing.notes || '-'}</dd>
          </dl>
          <div className="modal-actions">
            <button className="btn secondary" onClick={() => setViewing(null)}>Close</button>
          </div>
        </Modal>
      )}
    </>
  );
}
