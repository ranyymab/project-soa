export const ROLES = {
  ADMIN: {
    label: 'Administrator',
    desc: 'Full access to all hospital modules.',
    perms: ['patient.edit', 'appointment.manage', 'prescription.manage', 'lab.request', 'lab.process', 'lab.validate'],
    nav: ['dashboard', 'patients', 'appointments', 'prescriptions', 'laboratory', 'results'],
    accent: '#1d4ed8',
  },
  RECEPTIONIST: {
    label: 'Receptionist',
    desc: 'Register patients and manage appointments.',
    perms: ['patient.edit', 'appointment.manage'],
    nav: ['dashboard', 'patients', 'appointments'],
    accent: '#0d9488',
  },
  DOCTOR: {
    label: 'Doctor',
    desc: 'Patient records, prescriptions and lab results.',
    perms: ['appointment.manage', 'prescription.manage', 'lab.request', 'lab.validate'],
    nav: ['dashboard', 'patients', 'appointments', 'prescriptions', 'laboratory', 'results'],
    accent: '#6d28d9',
  },
  LAB_TECHNICIAN: {
    label: 'Laboratory technician',
    desc: 'Process analyses and fetch results from the laboratory system.',
    perms: ['lab.process'],
    nav: ['dashboard', 'patients', 'laboratory', 'results'],
    accent: '#c2410c',
  },
};

export const USERS = [
  { email: 'admin@hospital.tn', password: 'admin123', role: 'ADMIN', name: 'Nadia Ben Amor', title: 'Information systems manager' },
  { email: 'reception@hospital.tn', password: 'reception123', role: 'RECEPTIONIST', name: 'Ines Trabelsi', title: 'Front desk officer' },
  { email: 'doctor@hospital.tn', password: 'doctor123', role: 'DOCTOR', name: 'Dr Sami Khelifi', title: 'General practitioner' },
  { email: 'lab@hospital.tn', password: 'lab123', role: 'LAB_TECHNICIAN', name: 'Karim Bouzid', title: 'Laboratory technician' },
];

const STORE_KEY = 'hospital_registered_users';

function readRegistered() {
  try {
    const list = JSON.parse(localStorage.getItem(STORE_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeRegistered(list) {
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
}

export function authenticate(email, password) {
  const mail = String(email).trim().toLowerCase();
  const user = [...USERS, ...readRegistered()].find((u) => u.email.toLowerCase() === mail && u.password === password);
  if (!user) return null;
  const { password: _pw, ...safe } = user;
  return safe;
}

export function registerAccount({ name, email, password, role }) {
  const cleanName = String(name || '').trim();
  const mail = String(email || '').trim().toLowerCase();
  if (cleanName.length < 3) return { error: 'Enter your full name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return { error: 'Enter a valid email address.' };
  if (String(password || '').length < 6) return { error: 'The password must have at least 6 characters.' };
  if (!ROLES[role]) return { error: 'Choose a role.' };
  const exists = [...USERS, ...readRegistered()].some((u) => u.email.toLowerCase() === mail);
  if (exists) return { error: 'An account with this email already exists.' };
  const record = { email: mail, password, role, name: cleanName, title: ROLES[role].label };
  const list = readRegistered();
  list.push(record);
  writeRegistered(list);
  const { password: _pw, ...safe } = record;
  return { user: safe };
}

export const initials = (name) => String(name || '').replace(/^Dr\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
