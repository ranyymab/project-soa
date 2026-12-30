import React, { useCallback, useEffect, useState } from 'react';
import { API, api, fmtDateTime, fmtDate, fmtTime } from '../api.js';
import { StatusBadge, ErrorAlert, Loading, Empty, Icon, Donut, BarChart } from '../components.jsx';
import { ROLES } from '../auth.js';

const SERVICES = [
  { key: 'patients', name: 'patient-service', port: 8081, type: 'REST' },
  { key: 'appointments', name: 'appointment-service', port: 8082, type: 'REST' },
  { key: 'prescriptions', name: 'prescription-service', port: 8083, type: 'REST' },
  { key: 'laboratory', name: 'laboratory-service', port: 8084, type: 'REST' },
  { key: 'soap', name: 'legacy-lab-soap-service', port: 8085, type: 'SOAP' },
];

const HERO = {
  ADMIN: { title: 'System overview', text: 'All hospital services and activity at a glance.', icon: 'shield' },
  RECEPTIONIST: { title: 'Front desk', text: 'Register patients and keep the appointment calendar up to date.', icon: 'calendar' },
  DOCTOR: { title: 'Doctor workspace', text: 'Today\'s visits, prescriptions and laboratory results to validate.', icon: 'heart' },
  LAB_TECHNICIAN: { title: 'Laboratory bench', text: 'Process samples and collect results from the laboratory system.', icon: 'flask' },
};

export default function Dashboard({ user, can, navigate, notify }) {
  const role = user.role;
  const [data, setData] = useState(null);
  const [services, setServices] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [banner, setBanner] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    const timed = async (fn) => {
      const start = performance.now();
      try { const value = await fn(); return { ok: true, value, ms: Math.round(performance.now() - start) }; }
      catch (e) { return { ok: false, error: e, ms: Math.round(performance.now() - start) }; }
    };
    const [p, a, rx, lab, docs, soap] = await Promise.all([
      timed(() => api('GET', `${API.patients}/api/patients`)),
      timed(() => api('GET', `${API.appointments}/api/appointments`)),
      timed(() => api('GET', `${API.prescriptions}/api/prescriptions`)),
      timed(() => api('GET', `${API.laboratory}/api/analyses`)),
      timed(() => api('GET', `${API.appointments}/api/doctors`)),
      timed(() => fetch(`${API.soap}/legacy-lab?wsdl`, { mode: 'no-cors' })),
    ]);
    const core = [p, a, rx, lab].every((r) => !r.ok);
    if (core) {
      setError(p.error || a.error);
      setLoading(false);
      return;
    }
    setServices({
      patients: p, appointments: a, prescriptions: rx, laboratory: lab, soap,
    });
    setData({
      patients: p.value || [], appointments: a.value || [], prescriptions: rx.value || [],
      analyses: lab.value || [], doctors: docs.value || [],
      down: [p, a, rx, lab].filter((r) => !r.ok).length,
    });
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const runAction = async (a, action, label) => {
    setBusyId(a.id); setBanner(null);
    try {
      if (action === 'validate') await api('POST', `${API.laboratory}/api/analyses/${a.id}/validate`, { validatedBy: user.name });
      else await api('POST', `${API.laboratory}/api/analyses/${a.id}/${action}`);
      notify(label);
      await load();
    } catch (err) {
      if (err.status === 409 && action === 'fetch-result') {
        setBanner({ type: 'info', text: `Analysis #${a.id}: the legacy analyser is still processing the sample. Try again in a few seconds.` });
      } else {
        notify(err.message, 'error');
      }
      await load();
    }
    setBusyId(null);
  };

  if (loading && !data) return <div className="card"><Loading text="Loading your dashboard..." /></div>;
  if (error) {
    return (
      <div className="card">
        <ErrorAlert error={error} />
        <p className="muted">Some services may be stopped. Start the backend services and try again.</p>
        <button className="btn" onClick={() => { setLoading(true); load(); }}>Retry</button>
      </div>
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();
  const activePatients = data.patients.filter((p) => p.active).length;
  const upcoming = data.appointments
    .filter((a) => (a.status === 'SCHEDULED' || a.status === 'CONFIRMED') && new Date(a.dateTime) >= now)
    .sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const todayAppointments = data.appointments.filter((a) => a.dateTime.slice(0, 10) === today).sort((a, b) => a.dateTime.localeCompare(b.dateTime));
  const requested = data.analyses.filter((a) => a.status === 'REQUESTED');
  const inProgress = data.analyses.filter((a) => a.status === 'IN_PROGRESS');
  const completed = data.analyses.filter((a) => a.status === 'COMPLETED');
  const validated = data.analyses.filter((a) => a.status === 'VALIDATED');
  const cancelled = data.analyses.filter((a) => a.status === 'CANCELLED');
  const recentPatients = [...data.patients].sort((a, b) => b.id - a.id).slice(0, 6);
  const recentPrescriptions = [...data.prescriptions].sort((a, b) => b.id - a.id).slice(0, 5);
  const hero = HERO[role];

  const stat = (icon, value, label, page, tone) => (
    <button key={label} className="card stat" data-tone={tone} onClick={() => page && navigate(page)}>
      <div className="stat-icon"><Icon name={icon} size={22} /></div>
      <div>
        <div className="stat-value">{value}</div>
        <div className="stat-label">{label}</div>
      </div>
    </button>
  );

  return (
    <>
      <section className="hero">
        <div className="hero-glow" />
        <div className="hero-body">
          <div className="hero-kicker"><i className="pulse-dot" /> {ROLES[role].label} workspace</div>
          <h2>{hero.title}</h2>
          <p>{hero.text}</p>
          <div className="hero-actions">
            {role === 'RECEPTIONIST' && <>
              <button className="btn white" onClick={() => navigate('patients')}><Icon name="plus" size={16} />Register patient</button>
              <button className="btn ghost" onClick={() => navigate('appointments')}><Icon name="calendar" size={16} />New appointment</button>
            </>}
            {role === 'DOCTOR' && <>
              <button className="btn white" onClick={() => navigate('prescriptions')}><Icon name="prescription" size={16} />Prescriptions</button>
              <button className="btn ghost" onClick={() => navigate('laboratory')}><Icon name="flask" size={16} />Laboratory</button>
            </>}
            {role === 'LAB_TECHNICIAN' && <>
              <button className="btn white" onClick={() => navigate('laboratory')}><Icon name="flask" size={16} />Open bench</button>
              <button className="btn ghost" onClick={() => load()}><Icon name="bolt" size={16} />Refresh</button>
            </>}
            {role === 'ADMIN' && <>
              <button className="btn white" onClick={() => navigate('patients')}><Icon name="patients" size={16} />Patients</button>
              <button className="btn ghost" onClick={() => navigate('laboratory')}><Icon name="flask" size={16} />Laboratory</button>
              <button className="btn ghost" onClick={() => load()}><Icon name="bolt" size={16} />Refresh</button>
            </>}
          </div>
        </div>
        <div className="hero-art"><Icon name={hero.icon} size={120} /></div>
      </section>

      {banner && <div className={`alert ${banner.type}`}>{banner.text}</div>}

      {role === 'ADMIN' && (
        <>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {stat('patients', activePatients, 'Active patients', 'patients', 'blue')}
            {stat('calendar', upcoming.length, 'Upcoming appointments', 'appointments', 'teal')}
            {stat('prescription', data.prescriptions.length, 'Prescriptions', 'prescriptions', 'violet')}
            {stat('flask', requested.length + inProgress.length, 'Pending analyses', 'laboratory', 'amber')}
          </div>

          <div className="grid grid-2" style={{ marginBottom: 16 }}>
            <div className="card">
              <div className="card-title"><h2><Icon name="server" size={17} /> Service health</h2><button className="btn secondary sm" onClick={() => load()}>Check now</button></div>
              <ul className="svc-list">
                {SERVICES.map((s) => {
                  const r = services?.[s.key];
                  return (
                    <li key={s.key}>
                      <span className={`svc-dot ${r?.ok ? 'up' : 'down'}`} />
                      <span className="svc-name">{s.name}</span>
                      <span className={`badge ${s.type === 'SOAP' ? 'amber' : 'blue'}`}>{s.type}</span>
                      <span className="svc-meta">:{s.port}</span>
                      <span className="svc-meta">{r?.ok ? `${r.ms} ms` : 'down'}</span>
                    </li>
                  );
                })}
              </ul>
              <p className="small muted" style={{ marginBottom: 0 }}>Each service is checked directly from the browser.</p>
            </div>

            <div className="card">
              <div className="card-title"><h2><Icon name="flask" size={17} /> Laboratory pipeline</h2></div>
              <Donut centerLabel="analyses" centerValue={data.analyses.length} segments={[
                { label: 'Requested', value: requested.length, color: '#f59e0b' },
                { label: 'In progress', value: inProgress.length, color: '#3b82f6' },
                { label: 'Completed', value: completed.length, color: '#8b5cf6' },
                { label: 'Validated', value: validated.length, color: '#10b981' },
                { label: 'Cancelled', value: cancelled.length, color: '#cbd5e1' },
              ]} />
            </div>
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-title"><h2><Icon name="calendar" size={17} /> Upcoming appointments</h2><button className="btn secondary sm" onClick={() => navigate('appointments')}>Open calendar</button></div>
              {upcoming.length === 0 ? <Empty text="No upcoming appointments." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Date</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
                    <tbody>
                      {upcoming.slice(0, 6).map((a) => (
                        <tr key={a.id}><td>{fmtDateTime(a.dateTime)}</td><td><strong>{a.patientName}</strong></td><td>{a.doctorName}</td><td><StatusBadge value={a.status} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h2><Icon name="dashboard" size={17} /> Appointments by status</h2></div>
              <BarChart height={170} bars={['SCHEDULED', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((s, i) => ({
                label: s[0] + s.slice(1).toLowerCase(),
                value: data.appointments.filter((a) => a.status === s).length,
                color: ['#3b82f6', '#10b981', '#8b5cf6', '#94a3b8'][i],
              }))} />
              <dl className="kv" style={{ marginTop: 12 }}>
                <dt>Doctors</dt><dd>{data.doctors.length}</dd>
                <dt>Today's appointments</dt><dd>{todayAppointments.length}</dd>
                <dt>Results waiting validation</dt><dd>{completed.length}</dd>
              </dl>
            </div>
          </div>
        </>
      )}

      {role === 'RECEPTIONIST' && (
        <>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {stat('patients', activePatients, 'Active patients', 'patients', 'teal')}
            {stat('clock', todayAppointments.length, 'Appointments today', 'appointments', 'blue')}
            {stat('calendar', upcoming.length, 'Upcoming appointments', 'appointments', 'violet')}
            {stat('results', data.appointments.filter((a) => a.status === 'CONFIRMED').length, 'Confirmed visits', 'appointments', 'amber')}
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-title"><h2><Icon name="clock" size={17} /> Today's schedule</h2><button className="btn secondary sm" onClick={() => navigate('appointments')}>Open calendar</button></div>
              {todayAppointments.length === 0 ? <Empty text="No appointments scheduled today." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Time</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
                    <tbody>
                      {todayAppointments.map((a) => (
                        <tr key={a.id}><td><strong>{fmtTime(a.dateTime)}</strong></td><td>{a.patientName}</td><td>{a.doctorName}</td><td><StatusBadge value={a.status} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="card-title" style={{ marginTop: 18 }}><h2><Icon name="calendar" size={17} /> Next appointments</h2></div>
              {upcoming.length === 0 ? <Empty text="No upcoming appointments." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Date</th><th>Patient</th><th>Doctor</th></tr></thead>
                    <tbody>
                      {upcoming.slice(0, 5).map((a) => (
                        <tr key={a.id}><td>{fmtDateTime(a.dateTime)}</td><td><strong>{a.patientName}</strong></td><td>{a.doctorName}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h2><Icon name="patients" size={17} /> Recently registered patients</h2><button className="btn secondary sm" onClick={() => navigate('patients')}>Open patients</button></div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>ID</th><th>Patient</th><th>Phone</th><th>Registered</th></tr></thead>
                  <tbody>
                    {recentPatients.map((p) => (
                      <tr key={p.id}><td className="muted">#{p.id}</td><td><strong>{p.firstName} {p.lastName}</strong></td><td>{p.phone || '-'}</td><td>{fmtDate(p.createdAt)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="quick-tips">
                <div><strong><Icon name="plus" size={14} /> Fast registration</strong> Open the Patients page and click "Register patient".</div>
                <div><strong><Icon name="calendar" size={14} /> Booking check</strong> Use "Check availability" before saving a new appointment.</div>
              </div>
            </div>
          </div>
        </>
      )}

      {role === 'DOCTOR' && (
        <>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {stat('calendar', todayAppointments.length + upcoming.length, 'Upcoming visits', 'appointments', 'violet')}
            {stat('flask', completed.length, 'Results to validate', 'laboratory', 'amber')}
            {stat('results', validated.length, 'Validated results', 'results', 'teal')}
            {stat('prescription', data.prescriptions.length, 'Prescriptions', 'prescriptions', 'blue')}
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-title"><h2><Icon name="flask" size={17} /> Results waiting validation</h2><button className="btn secondary sm" onClick={() => navigate('laboratory')}>Open laboratory</button></div>
              {completed.length === 0 ? <Empty text="No results waiting for validation." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Analysis</th><th>Patient</th><th>Result</th><th></th></tr></thead>
                    <tbody>
                      {completed.map((a) => (
                        <tr key={a.id}>
                          <td><strong>{a.analysisName}</strong><div className="small muted">{a.legacyRequestId || '-'}</div></td>
                          <td>{a.patientName}</td>
                          <td><strong>{a.resultValue}</strong> <span className="small muted">{a.resultUnit}</span><div className="small muted">{a.referenceRange}</div></td>
                          <td>{can('lab.validate') && <button className="btn success sm" disabled={busyId === a.id} onClick={() => runAction(a, 'validate', 'Result validated')}>Validate</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-title"><h2><Icon name="calendar" size={17} /> Upcoming appointments</h2><button className="btn secondary sm" onClick={() => navigate('appointments')}>Open calendar</button></div>
              {upcoming.length === 0 ? <Empty text="No upcoming appointments." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Date</th><th>Patient</th><th>Doctor</th><th>Status</th></tr></thead>
                    <tbody>
                      {upcoming.slice(0, 6).map((a) => (
                        <tr key={a.id}><td>{fmtDateTime(a.dateTime)}</td><td><strong>{a.patientName}</strong></td><td>{a.doctorName}</td><td><StatusBadge value={a.status} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <div className="card-title"><h2><Icon name="prescription" size={17} /> Recent prescriptions</h2><button className="btn secondary sm" onClick={() => navigate('prescriptions')}>Open prescriptions</button></div>
              {recentPrescriptions.length === 0 ? <Empty /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>ID</th><th>Date</th><th>Patient</th><th>Doctor</th><th>Medications</th><th>Status</th></tr></thead>
                    <tbody>
                      {recentPrescriptions.map((p) => (
                        <tr key={p.id}><td className="muted">#{p.id}</td><td>{fmtDate(p.issuedAt)}</td><td><strong>{p.patientName}</strong></td><td>{p.doctorName}</td><td>{p.items.map((i) => i.medicationName).join(', ')}</td><td><StatusBadge value={p.status} /></td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {role === 'LAB_TECHNICIAN' && (
        <>
          <div className="grid grid-4" style={{ marginBottom: 16 }}>
            {stat('clock', requested.length, 'Samples to start', 'laboratory', 'amber')}
            {stat('bolt', inProgress.length, 'Analysing', 'laboratory', 'blue')}
            {stat('flask', completed.length, 'Awaiting validation', 'laboratory', 'violet')}
            {stat('results', validated.length, 'Validated', 'results', 'teal')}
          </div>

          <div className="grid grid-2">
            <div className="card">
              <div className="card-title"><h2><Icon name="flask" size={17} /> Sample queue</h2><button className="btn secondary sm" onClick={() => load()}>Refresh</button></div>
              {[...inProgress, ...requested].length === 0 ? <Empty text="No pending samples." /> : (
                <div className="table-wrap">
                  <table>
                    <thead><tr><th>Analysis</th><th>Patient</th><th>Legacy ref</th><th>Status</th><th></th></tr></thead>
                    <tbody>
                      {[...inProgress, ...requested].map((a) => (
                        <tr key={a.id}>
                          <td><strong>#{a.id} {a.analysisName}</strong><div className="small muted">{a.analysisCode}</div></td>
                          <td>{a.patientName}</td>
                          <td className="small">{a.legacyRequestId || '-'}</td>
                          <td><StatusBadge value={a.status} /></td>
                          <td>
                            {a.status === 'REQUESTED' && <button className="btn sm" disabled={busyId === a.id} onClick={() => runAction(a, 'start', 'Analysis started')}>Start</button>}
                            {a.status === 'IN_PROGRESS' && <button className="btn sm" disabled={busyId === a.id} onClick={() => runAction(a, 'fetch-result', 'Result received from the legacy system')}>Fetch result</button>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="small muted" style={{ marginBottom: 0 }}>The legacy analyser needs about 5 seconds per sample. Fetching too early returns HTTP 409.</p>
            </div>

            <div className="card">
              <div className="card-title"><h2><Icon name="server" size={17} /> Laboratory system link</h2><span className={`badge ${services?.soap?.ok ? 'green' : 'red'}`}>{services?.soap?.ok ? 'ONLINE' : 'OFFLINE'}</span></div>
              <dl className="kv">
                <dt>WSDL</dt><dd className="small">http://127.0.0.1:8085/legacy-lab?wsdl</dd>
                <dt>Operations</dt><dd>submitAnalysisRequest, getAnalysisStatus, getAnalysisResult</dd>
                <dt>Latency</dt><dd>{services?.soap?.ok ? `${services.soap.ms} ms` : '-'}</dd>
                <dt>Recent references</dt><dd>{data.analyses.slice(0, 4).map((a) => a.legacyRequestId).filter(Boolean).join(', ') || '-'}</dd>
              </dl>
              <div className="steps">
                <div className="step"><span>1</span>Submit request to the laboratory system</div>
                <div className="step"><span>2</span>Start the analysis on the bench (IN PROGRESS)</div>
                <div className="step"><span>3</span>Fetch the result once the analyser is done (COMPLETED)</div>
                <div className="step"><span>4</span>The doctor validates the result</div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
