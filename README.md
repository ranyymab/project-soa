# Systeme Hospitalier Interoperable (Hospital SOA)

University project - **SOA et Services Web**, 3eme annee Licence Informatique, ESSTHS, 2026-2027.

A modular hospital information system that demonstrates **interoperability between REST services (JAX-RS / Jersey)
and a simulated legacy SOAP service (JAX-WS / Metro)**, with a React administration interface.

> All patients, doctors, prescriptions and laboratory results are **fictional demonstration data**.

---

## 1. What the application does

| Module | Service | Port | Own database |
|---|---|---|---|
| Patient management | `patient-service` | 8081 | `hospital_patient` |
| Appointments and doctors | `appointment-service` | 8082 | `hospital_appointment` |
| Prescriptions and items | `prescription-service` | 8083 | `hospital_prescription` |
| Laboratory analyses + SOAP client | `laboratory-service` | 8084 | `hospital_lab` |
| Legacy laboratory system (SOAP) | `legacy-lab-soap-service` | 8085 | `hospital_legacy` |
| Web interface | `hospital-frontend` (React + Vite) | 5173 | - |

Each service owns its data. No service reads another service database: they call each other through REST or SOAP.

Main workflow (REST -> SOAP):

```
Receptionist registers patient -> schedules appointment -> Doctor opens record -> creates prescription
-> requests analysis -> laboratory-service saves REQUESTED and calls SOAP submitAnalysisRequest
-> technician starts the analysis (SOAP getAnalysisStatus) -> fetches the result (SOAP getAnalysisResult)
-> Doctor validates and retrieves the result
```

If the SOAP legacy system is unavailable, the laboratory service compensates (Saga): the local analysis is set to
`CANCELLED` and the caller receives **502 Bad Gateway** with a clear JSON error.

---

## 2. Technology choices (compatible with Java 21 on this PC)

| Layer | Technology | Version | Why |
|---|---|---|---|
| Language | OpenJDK (Temurin) | 21.0.11 | installed on the PC |
| Build | Maven multi-module | 3.9.16 | TP structure and Eclipse m2e |
| REST | Jakarta REST (JAX-RS) + Jersey | 3.1.9 | reference implementation used in TP3 |
| HTTP container | Embedded Tomcat (Jakarta EE 10) | 10.1.34 | Tomcat-style deployment, starts from a `Main` class |
| JSON | Jackson + jakarta JSON-P | 2.17.2 | JSON responses and errors |
| Persistence | JPA + Hibernate ORM | 6.6.4 | `persistence.xml`, entities, repositories |
| Database | MariaDB (XAMPP MySQL port 3306) | 10.4.32 | installed and running on the PC |
| SOAP | Jakarta XML Web Services (JAX-WS RI / Metro) | 4.0.2 | WSDL + SOAP XML + typed faults |
| Front end | React + Vite | 18 / 5 | requested modern UI |

`javax.*` vs `jakarta.*`: the professor's old TP uses `javax` Jersey 1/2 with Tomcat 8. On Java 21 the current
Jakarta stack (Jersey 3, Hibernate 6, Metro 4, Tomcat 10) is used. The architecture and concepts
(model / service / resource / repository, RestRouter, web.xml, persistence.xml, WSDL, JAX-WS) are unchanged.

---

## 3. Project structure

```
hospital-soa/
  pom.xml                        Maven parent (7 modules)
  hospital-common/               Shared code: JSON mapper, CORS, JSON errors, JPA helper, REST client
  legacy-lab-soap-contract/      SOAP contract: SEI, DTOs, typed faults + WSDL snapshot (resources/wsdl)
  legacy-lab-soap-service/       Legacy SOAP server (JAX-WS endpoint /legacy-lab), port 8085
  patient-service/               REST 8081  model / service / resource / repository / config / exception
  appointment-service/           REST 8082  appointments + doctors + availability
  prescription-service/          REST 8083  prescriptions + items + lab-request forwarding
  laboratory-service/            REST 8084  analyses + JAX-WS SOAP client + Saga compensation
  hospital-frontend/             React + Vite UI (role-based: admin, receptionist, doctor, lab technician)
  database/init.sql              Creates the 5 databases
  postman/HospitalSOA.postman_collection.json   Postman collection (56 checks in scripts/api-test.mjs)
  docs/                          Architecture, sequence diagrams, installation guide, report, screenshots
  scripts/start-all.sh, stop-all.sh, api-test.mjs
```

Every REST service follows the required layers:

```
patient-service/src/main/java/com/essths/hospital/patient/
  PatientServer.java      Main class (embedded Tomcat + Jersey)  - run it from Eclipse
  config/RestRouter.java  @ApplicationPath("/api") JAX-RS application configuration
  config/DataSeeder.java  Fictional demo data (only when tables are empty)
  model/                  JPA entities (Patient)
  repository/             JPQL database access
  service/                PatientService interface + PatientServiceImpl business rules/validation
  resource/               PatientResource JAX-RS endpoints
  (exceptions are in hospital-common: ApiException + ExceptionMappers -> consistent JSON errors)
```

---

## 4. REST API summary

Common error body: `{ "timestamp", "status", "error", "message", "path" }`.

| Status | Used for |
|---|---|
| 200 OK | reads and updates |
| 201 Created | creation (+ `Location` header) |
| 204 No Content | delete / deactivate |
| 400 Bad Request | validation errors, invalid dates, SOAP InvalidRequestFault |
| 404 Not Found | unknown resource (also when patient-service reports an unknown patient) |
| 409 Conflict | appointment overlap, invalid status transition, SOAP ResultNotAvailableFault |
| 500 Internal Server Error | unexpected error |
| 502 Bad Gateway | another service or the SOAP legacy system is unavailable / times out |

### Patients (`http://127.0.0.1:8081`)
`GET /api/patients?q=&active=` - `GET /api/patients/{id}` - `POST /api/patients` - `PUT /api/patients/{id}` -
`DELETE /api/patients/{id}` (deactivation) - `POST /api/patients/{id}/reactivate`

### Appointments (`http://127.0.0.1:8082`)
`GET /api/appointments?doctorId=&patientId=&status=&date=` - `GET /api/appointments/{id}` - `POST /api/appointments` -
`PUT /api/appointments/{id}` - `DELETE /api/appointments/{id}` (cancel) - `POST /api/appointments/{id}/confirm` -
`POST /api/appointments/{id}/complete` - `POST /api/appointments/{id}/cancel` -
`GET /api/appointments/availability?doctorId=&dateTime=&durationMinutes=` - `GET/POST /api/doctors`

Rules: a doctor cannot have overlapping active appointments (409), cancelled appointments do not block,
the patient must exist in patient-service (cross-service REST call), dates must be in the future.

### Prescriptions (`http://127.0.0.1:8083`)
`GET /api/prescriptions?patientId=&q=` - `GET /api/prescriptions/{id}` - `POST /api/prescriptions` -
`PUT /api/prescriptions/{id}` - `DELETE /api/prescriptions/{id}` - `POST /api/prescriptions/{id}/cancel` -
`POST /api/prescriptions/{id}/lab-requests` (forwards to laboratory-service)

### Laboratory (`http://127.0.0.1:8084`)
`GET /api/analyses?status=&patientId=` - `GET /api/analyses/{id}` - `GET /api/analyses/catalog` -
`POST /api/analyses` - `PUT /api/analyses/{id}` - `DELETE /api/analyses/{id}` -
`POST /api/analyses/{id}/start` - `POST /api/analyses/{id}/fetch-result` -
`POST /api/analyses/{id}/validate` - `POST /api/analyses/{id}/cancel`

Statuses: `REQUESTED -> IN_PROGRESS -> COMPLETED -> VALIDATED`, or `CANCELLED`.

---

## 5. SOAP interoperability

* Endpoint: `http://127.0.0.1:8085/legacy-lab`
* WSDL: `http://127.0.0.1:8085/legacy-lab?wsdl` (snapshot in `legacy-lab-soap-contract/src/main/resources/wsdl/legacy-lab.wsdl`)
* Namespace: `http://hospital.essths.tn/legacy/lab`
* Operations:
  * `submitAnalysisRequest(patientRef, prescriptionRef, analysisCode, requestedBy)` -> `requestId`, `status=RECEIVED`
  * `getAnalysisStatus(requestId)` -> `RECEIVED | PROCESSING | COMPLETED`
  * `getAnalysisResult(requestId)` -> result value, unit, range, interpretation (after ~5 s of simulated processing)
* Typed SOAP faults (SOAP 1.1 Fault with detail): `InvalidRequestFault` (unknown code, missing field),
  `RequestNotFoundFault`, `ResultNotAvailableFault`, `LegacySystemFault`.
* The simulated analyser produces fictional results for `CBC`, `GLUCOSE`, `CHOLESTEROL`.
* The client in `laboratory-service` is a real JAX-WS client (`jakarta.xml.ws.Service`, WSDL contract from
  the classpath, endpoint overridable with `LEGACY_SOAP_URL`, timeouts with `SOAP_CONNECT_TIMEOUT_MS` /
  `SOAP_READ_TIMEOUT_MS`).

---

## 6. Run it

```bash
# 1. databases (MariaDB, XAMPP, port 3306)
mysql -u root < database/init.sql

# 2. build all modules
mvn install -DskipTests

# 3. start SOAP (8085) then the 4 REST services (8081-8084)
bash scripts/start-all.sh            # or bash scripts/stop-all.sh to stop

# 4. front end
cd hospital-frontend && npm install && npm run dev     # http://127.0.0.1:5173

# 5. automated API checks (56 checks)
node scripts/api-test.mjs
```

Application URL: **http://127.0.0.1:5173/** - WSDL: **http://127.0.0.1:8085/legacy-lab?wsdl**

### Login accounts (demo, role-based)

The web interface starts with a login page. Each account opens its own dashboard and menus:

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@hospital.tn` | `admin123` |
| Receptionist | `reception@hospital.tn` | `reception123` |
| Doctor | `doctor@hospital.tn` | `doctor123` |
| Laboratory technician | `lab@hospital.tn` | `lab123` |

The login page shows the four accounts as clickable cards. The session is kept in the browser (`sessionStorage`)
and the logout button is in the bottom of the sidebar. This is a demonstration login without JWT.

Ports 8080 is already used by Oracle on this PC, so the services use 8081-8085.

Database settings default to local demo values (`root`, empty password, MariaDB on 127.0.0.1:3306).
They can be overridden with environment variables `DB_URL`, `DB_USER`, `DB_PASSWORD` (never commit real credentials).

---

## 7. Eclipse

Each module contains Eclipse `.project` / `.classpath` files (generated by `mvn eclipse:eclipse`) and is a Java
project. Start a service with **Run As > Java Application** on `PatientServer`, `AppointmentServer`,
`PrescriptionServer`, `LaboratoryServer` or `LegacyLabServer`. See `docs/INSTALLATION.md`.

---

## 8. Documentation

* `docs/ARCHITECTURE.md` - architecture diagram, decomposition, data ownership, error model, Saga
* `docs/SEQUENCE.md` - sequence diagrams (main workflow, SOAP failure compensation)
* `docs/INSTALLATION.md` - prerequisites, database, build, Eclipse import, run, Postman, troubleshooting
* `docs/RAPPORT.md` - final project report (French, university format)
* `docs/Rapport_Systeme_Hospitalier_Interoperable.pdf` - final report as PDF (diagrams and screenshots)
* `docs/report.html` - source of the PDF report
* `docs/screenshots/` - screenshots of the running application (login, dashboards, appointments, laboratory, patients)
* `postman/HospitalSOA.postman_collection.json` - Postman collection
