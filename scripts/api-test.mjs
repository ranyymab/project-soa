#!/usr/bin/env node
// End-to-end API test for the Hospital SOA project (uses only Node's built-in fetch).
// Usage: node scripts/api-test.mjs
const P = 'http://127.0.0.1:8081';
const A = 'http://127.0.0.1:8082';
const R = 'http://127.0.0.1:8083';
const L = 'http://127.0.0.1:8084';
const SOAP = 'http://127.0.0.1:8085/legacy-lab';

let pass = 0, fail = 0;
const failures = [];
function check(name, cond, info = '') {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; failures.push(name); console.log(`FAIL  ${name}  ${info}`); }
}
async function call(method, url, body, contentType = 'application/json') {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers['Content-Type'] = contentType;
    opts.headers['Accept'] = contentType === 'application/json' ? 'application/json' : 'text/xml';
    opts.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(url, opts);
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}
const future = (days, h = 10, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

console.log('=== 1. PATIENTS ===');
let r = await call('GET', `${P}/api/patients`);
check('GET /api/patients -> 200 list', r.status === 200 && Array.isArray(r.json) && r.json.length >= 6, r.text.slice(0, 200));

r = await call('POST', `${P}/api/patients`, { lastName: 'Test' });
check('POST /api/patients missing firstName -> 400 JSON error', r.status === 400 && r.json?.status === 400 && r.json?.message, r.text);

r = await call('POST', `${P}/api/patients`, {
  firstName: 'Rania', lastName: 'TestPatient', dateOfBirth: '1995-05-20', gender: 'FEMALE',
  phone: '+216 21 555 777', email: 'rania.test@example.tn', address: '1 Rue Test, Sousse'
});
check('POST /api/patients valid -> 201 + Location', r.status === 201 && r.json?.id && r.headers.get('location'), r.text);
const patientId = r.json.id;

r = await call('POST', `${P}/api/patients`, { firstName: 'Bad', lastName: 'Email', dateOfBirth: '1990-01-01', gender: 'MALE', email: 'not-an-email' });
check('POST /api/patients bad email -> 400', r.status === 400, r.text);

r = await call('GET', `${P}/api/patients/${patientId}`);
check('GET /api/patients/{id} -> 200', r.status === 200 && r.json.firstName === 'Rania', r.text);

r = await call('PUT', `${P}/api/patients/${patientId}`, {
  firstName: 'Rania', lastName: 'TestPatient', dateOfBirth: '1995-05-20', gender: 'FEMALE',
  phone: '+216 21 555 888', email: 'rania.test@example.tn', address: '2 Rue Test, Sousse'
});
check('PUT /api/patients/{id} -> 200 updated phone', r.status === 200 && r.json.phone === '+216 21 555 888', r.text);

r = await call('GET', `${P}/api/patients?q=trabelsi`);
check('GET /api/patients?q=trabelsi search -> 200', r.status === 200 && r.json.length >= 1 && r.json[0].lastName === 'Trabelsi', r.text);

r = await call('GET', `${P}/api/patients/999999`);
check('GET /api/patients/999999 -> 404 JSON', r.status === 404 && r.json?.status === 404, r.text);

console.log('\n=== 2. APPOINTMENTS ===');
r = await call('GET', `${A}/api/doctors`);
check('GET /api/doctors -> 200 list', r.status === 200 && r.json.length >= 4, r.text);

r = await call('POST', `${A}/api/appointments`, { patientId: 999999, doctorId: 1, dateTime: future(5, 9, 0), durationMinutes: 30 });
check('POST appointment unknown patient -> 404 (patient-service)', r.status === 404, r.text);

r = await call('POST', `${A}/api/appointments`, { patientId, doctorId: 1, dateTime: '2020-01-01T09:00:00' });
check('POST appointment past date -> 400', r.status === 400, r.text);

r = await call('POST', `${A}/api/appointments`, { patientId, doctorId: 1, dateTime: future(5, 9, 0), durationMinutes: 30, reason: 'Consultation' });
check('POST appointment valid -> 201 SCHEDULED', r.status === 201 && r.json.status === 'SCHEDULED' && r.json.patientName === 'Rania TestPatient', r.text);
const apptId = r.json.id;

r = await call('POST', `${A}/api/appointments`, { patientId, doctorId: 1, dateTime: future(5, 9, 15), durationMinutes: 30 });
check('POST overlapping appointment same doctor -> 409', r.status === 409 && r.json?.status === 409, r.text);

r = await call('POST', `${A}/api/appointments`, { patientId, doctorId: 2, dateTime: future(5, 9, 0), durationMinutes: 30 });
check('POST same time other doctor -> 201', r.status === 201, r.text);
const otherAppt = r.json.id;

r = await call('GET', `${A}/api/appointments/availability?doctorId=1&dateTime=${encodeURIComponent(future(5, 9, 15))}&durationMinutes=30`);
check('GET availability conflicting -> available=false', r.status === 200 && r.json.available === false && r.json.conflicts.length === 1, r.text);
r = await call('GET', `${A}/api/appointments/availability?doctorId=1&dateTime=${encodeURIComponent(future(5, 15, 0))}&durationMinutes=30`);
check('GET availability free slot -> available=true', r.status === 200 && r.json.available === true, r.text);

r = await call('PUT', `${A}/api/appointments/${apptId}`, { patientId, doctorId: 1, dateTime: future(6, 10, 0), durationMinutes: 45, reason: 'Moved' });
check('PUT appointment -> 200 moved', r.status === 200 && r.json.durationMinutes === 45 && r.json.dateTime.startsWith(future(6, 10, 0).slice(0, 16)), r.text);

r = await call('POST', `${A}/api/appointments/${apptId}/confirm`);
check('POST confirm -> 200 CONFIRMED', r.status === 200 && r.json.status === 'CONFIRMED', r.text);

r = await call('POST', `${A}/api/appointments/${otherAppt}/cancel`);
check('POST cancel -> 200 CANCELLED', r.status === 200 && r.json.status === 'CANCELLED', r.text);
r = await call('POST', `${A}/api/appointments`, { patientId, doctorId: 2, dateTime: future(5, 9, 0), durationMinutes: 30 });
check('Cancelled slot is free again -> 201', r.status === 201, r.text);
const reused = r.json.id;

r = await call('POST', `${A}/api/appointments/${apptId}/complete`);
check('POST complete -> 200 COMPLETED', r.status === 200 && r.json.status === 'COMPLETED', r.text);
r = await call('POST', `${A}/api/appointments/${apptId}/cancel`);
check('Cancel completed -> 409', r.status === 409, r.text);

r = await call('GET', `${A}/api/appointments?doctorId=1&patientId=${patientId}`);
check('GET appointments filtered by doctor+patient', r.status === 200 && r.json.length >= 1, r.text);

r = await call('DELETE', `${A}/api/appointments/${reused}`);
check('DELETE appointment -> 204', r.status === 204 && r.text === '', r.text);

console.log('\n=== 3. PRESCRIPTIONS ===');
r = await call('POST', `${R}/api/prescriptions`, { patientId, doctorName: 'Dr Sami Khelifi', items: [] });
check('POST prescription without items -> 400', r.status === 400, r.text);

const prescriptionBody = {
  patientId, doctorName: 'Dr Sami Khelifi', notes: 'Test prescription',
  items: [
    { medicationName: 'Paracetamol 500 mg', dosage: '1 tablet', frequency: '3 times per day', durationDays: 5, instructions: 'After meals' },
    { medicationName: 'Vitamin D 1000 IU', dosage: '1 capsule', frequency: 'Once per day', durationDays: 30, instructions: 'Morning' }
  ]
};
r = await call('POST', `${R}/api/prescriptions`, prescriptionBody);
check('POST prescription with 2 items -> 201', r.status === 201 && r.json.items.length === 2 && r.json.patientName === 'Rania TestPatient', r.text);
const prescId = r.json.id;

r = await call('GET', `${R}/api/prescriptions/${prescId}`);
check('GET prescription -> 200 with items', r.status === 200 && r.json.items.length === 2, r.text);

r = await call('PUT', `${R}/api/prescriptions/${prescId}`, { ...prescriptionBody, items: [prescriptionBody.items[0]] });
check('PUT prescription -> 200 with 1 item', r.status === 200 && r.json.items.length === 1, r.text);

r = await call('GET', `${R}/api/prescriptions?patientId=${patientId}`);
check('GET prescriptions?patientId', r.status === 200 && r.json.length === 1, r.text);

r = await call('POST', `${R}/api/prescriptions`, { patientId: 999999, doctorName: 'Dr X', items: prescriptionBody.items });
check('POST prescription unknown patient -> 404', r.status === 404, r.text);

const tempPresc = await call('POST', `${R}/api/prescriptions`, { ...prescriptionBody, notes: 'To delete' });
r = await call('DELETE', `${R}/api/prescriptions/${tempPresc.json.id}`);
check('DELETE prescription -> 204', r.status === 204, r.text);
r = await call('GET', `${R}/api/prescriptions/${tempPresc.json.id}`);
check('GET deleted prescription -> 404', r.status === 404, r.text);

console.log('\n=== 4. LABORATORY + SOAP ===');
r = await call('GET', `${L}/api/analyses/catalog`);
check('GET analyses catalog -> 3 codes', r.status === 200 && r.json.length === 3, r.text);

r = await call('POST', `${L}/api/analyses`, { patientId, analysisCode: 'UNKNOWN_CODE' });
check('POST analysis unknown code -> 400 (SOAP InvalidRequestFault)', r.status === 400 && /UNKNOWN_ANALYSIS_CODE|INVALID_REQUEST/.test(r.json?.message || ''), r.text);

const created = await call('POST', `${L}/api/analyses`, { patientId, prescriptionId: prescId, analysisCode: 'GLUCOSE', requestedBy: 'Dr Sami Khelifi' });
check('POST analysis -> 201 REQUESTED + legacyRequestId (SOAP submitAnalysisRequest)', created.status === 201 && created.json.status === 'REQUESTED' && created.json.legacyRequestId?.startsWith('LEG-'), created.text);
const analysisId = created.json.id;
const legacyId = created.json.legacyRequestId;
console.log('      legacyRequestId =', legacyId);

r = await call('POST', `${L}/api/analyses/${analysisId}/start`);
check('POST start -> 200 IN_PROGRESS (SOAP getAnalysisStatus)', r.status === 200 && r.json.status === 'IN_PROGRESS' && r.json.legacyStatus, r.text);

r = await call('POST', `${L}/api/analyses/${analysisId}/fetch-result`);
check('POST fetch-result too early -> 409 (SOAP ResultNotAvailableFault)', r.status === 409, r.text);

console.log('      waiting 6s for simulated legacy analyser...');
await sleep(6000);

r = await call('POST', `${L}/api/analyses/${analysisId}/fetch-result`);
check('POST fetch-result after processing -> 200 COMPLETED with result (SOAP getAnalysisResult)', r.status === 200 && r.json.status === 'COMPLETED' && r.json.resultValue && r.json.resultUnit, r.text);
console.log('      result:', r.json?.resultValue, r.json?.resultUnit, '|', r.json?.referenceRange);

r = await call('POST', `${L}/api/analyses/${analysisId}/validate`, { validatedBy: 'Dr Sami Khelifi' });
check('POST validate -> 200 VALIDATED by doctor', r.status === 200 && r.json.status === 'VALIDATED' && r.json.validatedBy === 'Dr Sami Khelifi', r.text);

r = await call('POST', `${L}/api/analyses/${analysisId}/validate`, { validatedBy: 'Dr Sami Khelifi' });
check('Validate twice -> 409', r.status === 409, r.text);

r = await call('POST', `${L}/api/analyses/${analysisId}/cancel`);
check('Cancel validated analysis -> 409', r.status === 409, r.text);

r = await call('GET', `${L}/api/analyses?status=VALIDATED&patientId=${patientId}`);
check('GET analyses?status=VALIDATED&patientId -> contains result', r.status === 200 && r.json.some(a => a.id === analysisId), r.text);

// Prescription -> laboratory forwarding (orchestration REST -> REST -> SOAP)
r = await call('POST', `${R}/api/prescriptions/${prescId}/lab-requests`, { analysisCode: 'CBC' });
check('POST prescription lab-request -> 201 analysis created via laboratory-service', r.status === 201 && r.json.prescriptionId === prescId && r.json.analysisCode === 'CBC' && r.json.legacyRequestId, r.text);
const forwardedId = r.json.id;

r = await call('POST', `${L}/api/analyses/${forwardedId}/cancel`);
check('POST cancel analysis -> 200 CANCELLED', r.status === 200 && r.json.status === 'CANCELLED', r.text);

r = await call('DELETE', `${L}/api/analyses/${forwardedId}`);
check('DELETE analysis -> 204', r.status === 204, r.text);
r = await call('GET', `${L}/api/analyses/${forwardedId}`);
check('GET deleted analysis -> 404', r.status === 404, r.text);

console.log('\n=== 5. SOAP DIRECT ===');
r = await call('POST', `${L}/api/analyses`, { patientId, analysisCode: 'CHOLESTEROL' });
const cholId = r.json.id;
const cholLegacy = r.json.legacyRequestId;

const wsdl = await fetch(`${SOAP}?wsdl`).then(x => x.text());
check('GET ?wsdl -> 200 WSDL with 3 operations', /definitions/.test(wsdl) && wsdl.includes('submitAnalysisRequest') && wsdl.includes('getAnalysisStatus') && wsdl.includes('getAnalysisResult'));

const soapEnvelope = (op, inner) => `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://hospital.essths.tn/legacy/lab"><soap:Body>${inner}</soap:Body></soap:Envelope>`;
r = await call('POST', SOAP, soapEnvelope('getAnalysisStatus', `<ns:getAnalysisStatus><requestId>${cholLegacy}</requestId></ns:getAnalysisStatus>`), 'text/xml');
check('SOAP getAnalysisStatus -> 200 XML with status', r.status === 200 && /getAnalysisStatusResponse/.test(r.text) && /(RECEIVED|PROCESSING|COMPLETED)/.test(r.text), r.text.slice(0, 300));

r = await call('POST', SOAP, soapEnvelope('getAnalysisStatus', `<ns:getAnalysisStatus><requestId>DOES-NOT-EXIST</requestId></ns:getAnalysisStatus>`), 'text/xml');
check('SOAP getAnalysisStatus unknown id -> SOAP Fault RequestNotFoundFault', r.status === 500 && /RequestNotFoundFault/.test(r.text) && /REQUEST_NOT_FOUND/.test(r.text), r.text.slice(0, 300));

r = await call('POST', SOAP, soapEnvelope('submitAnalysisRequest', `<ns:submitAnalysisRequest><ns:submitAnalysisRequest><patientRef>1</patientRef><prescriptionRef>1</prescriptionRef><analysisCode>BAD</analysisCode><requestedBy>test</requestedBy></ns:submitAnalysisRequest></ns:submitAnalysisRequest>`), 'text/xml');
check('SOAP submitAnalysisRequest bad code -> SOAP Fault InvalidRequestFault', r.status === 500 && /InvalidRequestFault/.test(r.text) && /UNKNOWN_ANALYSIS_CODE/.test(r.text), r.text.slice(0, 300));

r = await call('POST', SOAP, soapEnvelope('getAnalysisResult', `<ns:getAnalysisResult><requestId>${cholLegacy}</requestId></ns:getAnalysisResult>`), 'text/xml');
check('SOAP getAnalysisResult early -> SOAP Fault ResultNotAvailableFault', r.status === 500 && /ResultNotAvailableFault/.test(r.text), r.text.slice(0, 300));

r = await call('POST', SOAP, '<not-soap>invalid xml', 'text/xml');
check('SOAP invalid XML -> SOAP Fault / HTTP 500', r.status === 500 && /Fault/i.test(r.text), r.text.slice(0, 200));

// clean up the cholesterol analysis
await call('DELETE', `${L}/api/analyses/${cholId}`);

console.log('\n=== 6. FULL WORKFLOW SUMMARY ===');
r = await call('GET', `${P}/api/patients/${patientId}`);
check('Workflow: patient record exists', r.status === 200);
r = await call('GET', `${A}/api/appointments?patientId=${patientId}`);
check('Workflow: patient appointments visible', r.status === 200 && r.json.length >= 1);
r = await call('GET', `${R}/api/prescriptions?patientId=${patientId}`);
check('Workflow: patient prescriptions visible', r.status === 200 && r.json.length >= 1);
r = await call('GET', `${L}/api/analyses?patientId=${patientId}`);
check('Workflow: patient lab history visible', r.status === 200 && r.json.some(a => a.status === 'VALIDATED'));

console.log(`\n===== RESULT: ${pass} passed, ${fail} failed =====`);
if (fail) { console.log('Failed:', failures.join(' | ')); process.exit(1); }
