import React, { useEffect, useState } from 'react';
import { API, api, fmtDateTime } from '../api.js';
import { StatusBadge, ErrorAlert, Loading, Empty } from '../components.jsx';

export default function Results() {
  const [analyses, setAnalyses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const data = await api('GET', `${API.laboratory}/api/analyses`);
      setAnalyses(data.filter((a) => a.resultValue));
    } catch (e) { setError(e); }
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const visible = analyses.filter((a) => {
    if (status && a.status !== status) return false;
    if (text && !`${a.patientName} ${a.analysisName} ${a.analysisCode}`.toLowerCase().includes(text.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="card">
      <div className="toolbar">
        <input className="input" style={{ minWidth: 240 }} placeholder="Search by patient or analysis..." value={text} onChange={(e) => setText(e.target.value)} />
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All results</option>
          <option value="COMPLETED">Completed (waiting validation)</option>
          <option value="VALIDATED">Validated (available to doctors)</option>
        </select>
        <button className="btn secondary" onClick={load}>Refresh</button>
      </div>
      <ErrorAlert error={error} />
      {loading ? <Loading /> : visible.length === 0 ? <Empty text="No laboratory results yet." /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Analysis</th><th>Patient</th><th>Legacy ref</th><th>Result</th><th>Reference range</th><th>Interpretation</th><th>Status</th><th>Validated by</th></tr></thead>
            <tbody>
              {visible.map((a) => (
                <tr key={a.id}>
                  <td><strong>{a.analysisName}</strong><div className="small muted">{a.analysisCode} - requested {fmtDateTime(a.createdAt)}</div></td>
                  <td>{a.patientName}</td>
                  <td className="small">{a.legacyRequestId || '-'}</td>
                  <td><strong>{a.resultValue}</strong> <span className="small muted">{a.resultUnit}</span></td>
                  <td className="small">{a.referenceRange || '-'}</td>
                  <td>{a.interpretation || '-'}</td>
                  <td><StatusBadge value={a.status} /></td>
                  <td>{a.validatedBy ? <span>{a.validatedBy}<div className="small muted">{fmtDateTime(a.validatedAt)}</div></span> : <span className="muted">Pending</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
