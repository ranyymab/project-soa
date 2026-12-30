import React from 'react';

const ICON_PATHS = {
  dashboard: 'M3 13h8V3H3v10zm10 8h8V11h-8v10zM3 21h8v-6H3v6zM13 9h8V3h-8v6z',
  patients: 'M16 11c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 3-1.34 3-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  calendar: 'M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm0 16H5V8h14v11zM7 10h5v5H7z',
  prescription: 'M4 3h10a5 5 0 0 1 5 5 5 5 0 0 1-4 4.9L19 21h-3l-3.9-8H7v8H4V3zm3 3v4h7a2 2 0 0 0 0-4H7z',
  flask: 'M9 3h6v2h-1v4.6l4.8 8.3A2 2 0 0 1 17.1 21H6.9a2 2 0 0 1-1.7-3.1L10 9.6V5H9V3zm2 2v5.1l-1.2 2h4.4L13 10.1V5h-2z',
  results: 'M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm-2 14-4-4 1.4-1.4L10 14.2l6.6-6.6L18 9l-8 8z',
  logout: 'M17 7l-1.4 1.4L18.2 11H8v2h10.2l-2.6 2.6L17 17l5-5-5-5zM4 5h6V3H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h6v-2H4V5z',
  shield: 'M12 1 3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z',
  clock: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z',
  heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  bolt: 'M11 21h-1l1-7H7.5c-.88 0-.33-.75-.31-.78C8.48 10.94 10.42 7.54 13.01 3h1l-1 7h3.51c.4 0 .62.19.4.66C12.97 17.55 11 21 11 21z',
  lock: 'M18 8h-1V6a5 5 0 0 0-10 0v2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2zM9 6a3 3 0 0 1 6 0v2H9V6zm3 12a2 2 0 1 1 0-4 2 2 0 0 1 0 4z',
  arrow: 'M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8-8-8z',
  plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
  server: 'M4 1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm0 14h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1zM7 4v2h2V4H7zm0 14v2h2v-2H7z',
};

export function Icon({ name, size = 18, className = '' }) {
  return (
    <svg className={`icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={ICON_PATHS[name] || ICON_PATHS.dashboard} />
    </svg>
  );
}

export function StatusBadge({ value }) {
  const map = {
    SCHEDULED: 'blue', CONFIRMED: 'green', COMPLETED: 'violet', CANCELLED: 'grey',
    REQUESTED: 'amber', IN_PROGRESS: 'blue', VALIDATED: 'green',
    ACTIVE: 'green',
  };
  return <span className={`badge ${map[value] || 'grey'}`}>{String(value || '').replace('_', ' ')}</span>;
}

export function Modal({ title, children, onClose, wide }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export function ErrorAlert({ error }) {
  if (!error) return null;
  return (
    <div className="alert error">
      <strong>{error.status ? `Error ${error.status}: ` : 'Error: '}</strong>{error.message}
    </div>
  );
}

export function Toast({ toast, onClose }) {
  React.useEffect(() => {
    if (!toast) return;
    const t = setTimeout(onClose, 3500);
    return () => clearTimeout(t);
  }, [toast, onClose]);
  if (!toast) return null;
  return <div className={`toast ${toast.type === 'error' ? 'error' : ''}`} onClick={onClose}>{toast.message}</div>;
}

export function Loading({ text = 'Loading...' }) {
  return <div className="loading"><span className="spinner" />{text}</div>;
}

export function Empty({ text = 'No records found.' }) {
  return <div className="empty">{text}</div>;
}

export function Donut({ segments, size = 148, thickness = 18, centerLabel, centerValue }) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="donut">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e8eff8" strokeWidth={thickness} />
        {total === 0 ? null : segments.filter((s) => s.value > 0).map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle key={s.label} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={s.color} strokeWidth={thickness}
              strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} strokeLinecap="butt"
              transform={`rotate(-90 ${size / 2} ${size / 2})`} className="donut-seg" />
          );
          offset += len;
          return el;
        })}
        <text x="50%" y="47%" textAnchor="middle" className="donut-value">{centerValue ?? total}</text>
        <text x="50%" y="60%" textAnchor="middle" className="donut-label">{centerLabel}</text>
      </svg>
      <ul className="legend">
        {segments.map((s) => (
          <li key={s.label}><span className="dot" style={{ background: s.color }} />{s.label}<strong>{s.value}</strong></li>
        ))}
      </ul>
    </div>
  );
}

export function BarChart({ bars, height = 150 }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="bars" style={{ height }}>
      {bars.map((b) => (
        <div key={b.label} className="bar-col" title={`${b.label}: ${b.value}`}>
          <span className="bar-val">{b.value}</span>
          <div className="bar-track">
            <div className="bar-fill" style={{ height: `${Math.max(4, (b.value / max) * 100)}%`, background: b.color }} />
          </div>
          <span className="bar-label">{b.label}</span>
        </div>
      ))}
    </div>
  );
}
