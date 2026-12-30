# Architecture - Systeme Hospitalier Interoperable

## 1. Global architecture

```mermaid
flowchart LR
    subgraph Client["Browser"]
        UI["React + Vite UI<br/>localhost:5173<br/>Admin / Receptionist / Doctor / Lab technician"]
    end

    subgraph REST["REST services (JAX-RS / Jersey on embedded Tomcat 10.1)"]
        PS["patient-service :8081<br/>/api/patients"]
        AS["appointment-service :8082<br/>/api/appointments, /api/doctors"]
        RS["prescription-service :8083<br/>/api/prescriptions"]
        LS["laboratory-service :8084<br/>/api/analyses<br/>+ JAX-WS SOAP client"]
    end

    subgraph SOAP["Simulated legacy system"]
        LEG["legacy-lab-soap-service :8085<br/>/legacy-lab?wsdl<br/>JAX-WS (Metro)"]
    end

    DB1[(hospital_patient)]
    DB2[(hospital_appointment)]
    DB3[(hospital_prescription)]
    DB4[(hospital_lab)]
    DB5[(hospital_legacy)]

    UI -->|REST JSON| PS
    UI -->|REST JSON| AS
    UI -->|REST JSON| RS
    UI -->|REST JSON| LS

    AS -->|"GET /api/patients/{id}"| PS
    RS -->|"GET /api/patients/{id}"| PS
    RS -->|"POST /api/analyses"| LS
    LS -->|"GET /api/patients/{id}"| PS
    LS -->|"GET /api/prescriptions/{id}"| RS

    LS ==>|"SOAP/XML over HTTP<br/>submitAnalysisRequest<br/>getAnalysisStatus<br/>getAnalysisResult"| LEG

    PS --- DB1
    AS --- DB2
    RS --- DB3
    LS --- DB4
    LEG --- DB5
```

## 2. Service decomposition

| Service | Responsibility | Owns data | Synchronous calls |
|---|---|---|---|
| patient-service | Register, search, update, deactivate patients | `hospital_patient.patients` | none |
| appointment-service | Doctors, appointments, availability, overlap rules | `hospital_appointment.appointments`, `doctors` | patient-service |
| prescription-service | Prescriptions + items, lab analysis requests | `hospital_prescription.prescriptions`, `prescription_items` | patient-service, laboratory-service |
| laboratory-service | Analyses lifecycle, results, validation, SOAP integration | `hospital_lab.analyses` | patient-service, prescription-service, **legacy SOAP** |
| legacy-lab-soap-service | Simulated old laboratory system (SOAP + WSDL) | `hospital_legacy.legacy_lab_request` | none |

No service reads the database of another service. All data is fictional.

## 3. Internal structure of a REST service

```
model/       JPA entities and request bodies (JSON mapping)
repository/  JPQL queries and transactions (Jpa.inTransaction)
service/     Interface + implementation: validation and business rules
resource/    JAX-RS resource classes (@Path, @GET, @POST, ...) -> HTTP codes
config/      RestRouter (@ApplicationPath("/api"), Jackson, CORS, exception mappers), DataSeeder
exception/   Shared ApiException hierarchy and ExceptionMappers (hospital-common)
```

## 4. Data model

```mermaid
erDiagram
    PATIENT ||--o{ APPOINTMENT : "patientId (by REST)"
    DOCTOR ||--o{ APPOINTMENT : "doctorId"
    PATIENT ||--o{ PRESCRIPTION : "patientId (by REST)"
    PRESCRIPTION ||--|{ PRESCRIPTION_ITEM : contains
    PATIENT ||--o{ ANALYSIS : "patientId (by REST)"
    PRESCRIPTION ||--o{ ANALYSIS : "prescriptionId (optional)"
    ANALYSIS }o--|| LEGACY_REQUEST : "legacyRequestId (SOAP)"

    PATIENT { bigint id PK string first_name string last_name date date_of_birth string gender string phone string email string address boolean active datetime created_at }
    DOCTOR { bigint id PK string first_name string last_name string specialty boolean active }
    APPOINTMENT { bigint id PK bigint patient_id string patient_name bigint doctor_id string doctor_name datetime appointment_date_time int duration_minutes string status datetime created_at }
    PRESCRIPTION { bigint id PK bigint patient_id string patient_name string doctor_name date issued_at string status }
    PRESCRIPTION_ITEM { bigint id PK bigint prescription_id string medication_name string dosage string frequency int duration_days string instructions }
    ANALYSIS { bigint id PK bigint patient_id bigint prescription_id string analysis_code string status string legacy_request_id string result_value string validated_by }
    LEGACY_REQUEST { bigint id PK string request_id string analysis_code datetime submitted_at string result_value }
```

Reference integrity between services is checked through REST calls (for example appointment-service asks
patient-service whether the patient exists before saving an appointment).

## 5. Error handling

`hospital-common` defines `ApiException` and JAX-RS `ExceptionMapper`s. Every error, from every service, has the same JSON shape:

```json
{ "timestamp": "2026-12-30T19:06:22.895Z", "status": 409, "error": "Conflict",
  "message": "Doctor Dr Sami Khelifi is not available: overlap with appointment 3 at ...", "path": "api/appointments" }
```

SOAP faults are translated by the laboratory SOAP client:

| SOAP fault | laboratory-service response |
|---|---|
| InvalidRequestFault / UNKNOWN_ANALYSIS_CODE | 400 Bad Request, local request compensated (CANCELLED) |
| ResultNotAvailableFault | 409 Conflict ("Result not ready yet") |
| RequestNotFoundFault | 409 Conflict |
| SOAP unavailable / timeout | 502 Bad Gateway, local request compensated (CANCELLED) |

## 6. Distributed transaction: simple Saga with compensation

Creating an analysis touches two systems (laboratory database + legacy SOAP system). A lightweight Saga is used:

1. **Local step**: analysis saved as `REQUESTED` in `hospital_lab`.
2. **Remote step**: `submitAnalysisRequest` SOAP call to the legacy system.
3. **Success**: `legacyRequestId` is stored, response `201 Created`.
4. **Failure (SOAP down / timeout)**: **compensation** sets the analysis to `CANCELLED` with a note
   "Compensated: ..." and the REST caller receives `502 Bad Gateway`. The trace of the failed attempt stays in the database.
5. **SOAP InvalidRequestFault**: the caller gets `400 Bad Request`; the local record is also compensated.

No message broker (RabbitMQ) is used: the workflow is synchronous and easy to demonstrate.

## 7. Front end

React 18 + Vite 5, no external UI library. Palette: white / light blue medical style.
Role selector in the sidebar limits the navigation and the available actions:

| Role | Screens | Main actions |
|---|---|---|
| ADMIN | all | everything, including validation |
| RECEPTIONIST | Dashboard, Patients, Appointments | register/edit/deactivate patients, schedule/confirm/complete/cancel appointments |
| DOCTOR | Dashboard, Patients, Appointments, Prescriptions, Laboratory, Results | patient record (appointments, prescriptions, lab history), prescriptions, request analyses, validate results |
| LAB_TECHNICIAN | Dashboard, Patients, Laboratory, Results | start analysis, fetch result from legacy SOAP system |

The front end only uses real REST endpoints (`fetch`), with loading states, error alerts from the JSON error body,
and status badges. CORS is enabled on each REST service by a JAX-RS filter in `hospital-common`.
