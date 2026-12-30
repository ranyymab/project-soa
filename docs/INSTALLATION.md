# Installation and demonstration guide

## 1. Prerequisites (present on this PC)

| Software | Version found | Notes |
|---|---|---|
| Windows 11 + Git Bash | - | commands below use bash |
| JDK | Temurin 21.0.11 (`JAVA_HOME` set) | needed by Maven and the services |
| Maven | 3.9.16 | `mvn -version` |
| MariaDB (XAMPP) | 10.4.32 on port 3306, user `root`, empty password | started by XAMPP |
| Node.js / npm | 22.13.1 / 11.17.0 | front end and `scripts/api-test.mjs` |
| Eclipse IDE | 4.24 (2022-06) Java IDE with m2e | project import |
| Ports | 8081-8085 and 5173 must be free | port 8080 is used by Oracle on this PC |

No Tomcat installation is needed: every REST service embeds Tomcat 10.1 (Jakarta EE 10) and starts from its `Main` class.

## 2. Database configuration

Databases (one per service):

| Database | Service |
|---|---|
| `hospital_patient` | patient-service |
| `hospital_appointment` | appointment-service |
| `hospital_prescription` | prescription-service |
| `hospital_lab` | laboratory-service |
| `hospital_legacy` | legacy-lab-soap-service |

```bash
cd hospital-soa
"/c/xampp/mysql/bin/mysql.exe" -u root < database/init.sql
"/c/xampp/mysql/bin/mysql.exe" -u root -e "SHOW DATABASES LIKE 'hospital%';"
```

Tables are created by Hibernate (`hibernate.hbm2ddl.auto=update`) from the entities on first start, and fictional
demo data is inserted when a table is empty (6 patients, 4 doctors, 3 appointments, 1 prescription, 1 validated CBC).

Connection settings: each service has `src/main/resources/META-INF/persistence.xml` and its `Main` class passes
the database URL/user/password to JPA. Defaults are local demo values (`root`, no password). Override them with
environment variables `DB_URL`, `DB_USER`, `DB_PASSWORD` (do not commit real credentials).

## 3. Build

```bash
cd hospital-soa
mvn clean install -DskipTests
```

Result: 7 Maven modules. Each service produces an executable shaded jar in `target/`:
`patient-service/target/patient-service-1.0.0.jar`, etc.

## 4. Start the backend

Option A - scripts:

```bash
cd hospital-soa
bash scripts/start-all.sh      # starts 8085 then 8081-8084, logs in logs/*.log
bash scripts/stop-all.sh       # stops the processes listening on 8081-8085
```

Option B - one terminal per service (or from Eclipse):

```bash
java -jar legacy-lab-soap-service/target/legacy-lab-soap-service-1.0.0.jar   # 8085 first
java -jar patient-service/target/patient-service-1.0.0.jar                   # 8081
java -jar appointment-service/target/appointment-service-1.0.0.jar           # 8082
java -jar prescription-service/target/prescription-service-1.0.0.jar         # 8083
java -jar laboratory-service/target/laboratory-service-1.0.0.jar             # 8084
```

Check:

```bash
curl http://127.0.0.1:8081/api/patients
curl http://127.0.0.1:8082/api/doctors
curl http://127.0.0.1:8083/api/prescriptions
curl http://127.0.0.1:8084/api/analyses
curl http://127.0.0.1:8085/legacy-lab?wsdl
```

Environment variables (optional): `PATIENT_PORT`, `APPOINTMENT_PORT`, `PRESCRIPTION_PORT`, `LAB_PORT`,
`LEGACY_SOAP_PORT`, `PATIENT_SERVICE_URL`, `PRESCRIPTION_SERVICE_URL`, `LAB_SERVICE_URL`, `LEGACY_SOAP_URL`,
`SOAP_CONNECT_TIMEOUT_MS` (3000), `SOAP_READ_TIMEOUT_MS` (5000), `LEGACY_PROCESSING_SECONDS` (5).

## 5. Start the front end

```bash
cd hospital-frontend
npm install
npm run dev            # http://127.0.0.1:5173
# production build: npm run build && npm run preview
```

Application URL: **http://127.0.0.1:5173/**

## 6. Import and run in Eclipse

A ready-to-use workspace exists at `C:\Users\DELL\hospital-eclipse-workspace`: the 7 Maven modules are directly in it and are already loaded in Eclipse.
Each module contains `.project` and `.classpath` (generated with `mvn eclipse:eclipse`).

To import in any Eclipse workspace:

1. `File > Import... > General > Existing Projects into Workspace`.
2. `Select root directory`: `<path>/hospital-soa`.
3. All 7 modules are detected: `hospital-common`, `legacy-lab-soap-contract`, `legacy-lab-soap-service`,
   `patient-service`, `appointment-service`, `prescription-service`, `laboratory-service`. Finish.
4. If the `M2_REPO` classpath variable is missing: `Window > Preferences > Java > Build Path > Classpath Variables`
   > New > name `M2_REPO`, path `C:/Users/DELL/.m2/repository` (or right-click the projects > Maven > Update Project).
5. Run a service: expand a module, open the Main class (for example
   `patient-service > src/main/java > com.essths.hospital.patient > PatientServer.java`), right-click >
   `Run As > Java Application`. The console shows `patient-service started: http://127.0.0.1:8081/api/patients`.
6. Debug: `Debug As > Java Application`. Restart: `Run > Restart` (or stop/start in the Console view).
   Start order: `LegacyLabServer`, then `PatientServer`, `AppointmentServer`, `PrescriptionServer`, `LaboratoryServer`.

The Eclipse console shows the log output. Ports are set in each `Main` class (environment variable or default).

## 7. Test REST endpoints (Postman)

Import `postman/HospitalSOA.postman_collection.json` in Postman. It contains 6 folders
(Patients, Appointments, Prescriptions, Laboratory, SOAP, Failure scenarios) with test scripts and collection
variables (`patientUrl`, `appointmentUrl`, `prescriptionUrl`, `labUrl`, `soapUrl`, ids).

Without Postman, the same checks run with Node:

```bash
node scripts/api-test.mjs        # 56 checks: CRUD, validation, conflicts, SOAP, workflow, errors
```

## 8. Test SOAP independently

WSDL: <http://127.0.0.1:8085/legacy-lab?wsdl> (saved copy: `legacy-lab-soap-contract/src/main/resources/wsdl/legacy-lab.wsdl`).

Example: status of an unknown request (SOAP Fault `RequestNotFoundFault`):

```bash
curl -s -X POST http://127.0.0.1:8085/legacy-lab \
  -H "Content-Type: text/xml; charset=utf-8" -H 'SOAPAction: ""' \
  -d '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://hospital.essths.tn/legacy/lab"><soap:Body><ns:getAnalysisStatus><requestId>NOPE</requestId></ns:getAnalysisStatus></soap:Body></soap:Envelope>'
```

## 9. Failure scenarios

| Scenario | How to reproduce | Expected |
|---|---|---|
| SOAP service down | stop `legacy-lab-soap-service`, POST `/api/analyses` | 502 Bad Gateway, analysis saved as CANCELLED (Saga compensation) |
| SOAP timeout | set `SOAP_READ_TIMEOUT_MS=100` for laboratory-service, POST `/api/analyses` | 502 Bad Gateway, compensated |
| SOAP InvalidRequestFault | POST `/api/analyses` with `analysisCode: "UNKNOWN_CODE"` | 400 Bad Request |
| Result not ready | POST `/api/analyses/{id}/fetch-result` before 5 s | 409 Conflict, still IN_PROGRESS |
| patient-service down | stop `patient-service`, POST `/api/appointments` | 502 Bad Gateway |
| Overlap | two appointments of the same doctor that overlap | 409 Conflict |
| Missing resource | GET `/api/patients/999999` | 404 JSON error |

## 10. Complete workflow demonstration (UI)

1. Open http://127.0.0.1:5173/ - role **Receptionist**: Patients > Register patient; Appointments > New appointment.
2. Role **Doctor**: Patients > Record (appointments, prescriptions, lab history tabs); Prescriptions > New prescription.
3. Prescriptions: **Request analysis** (CBC, GLUCOSE or CHOLESTEROL) - analysis is created in laboratory-service and
   submitted to the SOAP service (legacy reference `LEG-2026-xxxx`).
4. Role **Laboratory technician**: Laboratory > **Start** (IN_PROGRESS), wait ~5 s, **Fetch result** (COMPLETED).
5. Role **Doctor**: Laboratory > **Validate** (VALIDATED); Results page shows the validated result.
