# Sequence diagrams

## 1. Main workflow (patient -> appointment -> prescription -> analysis -> SOAP -> result)

```mermaid
sequenceDiagram
    autonumber
    actor R as Receptionist
    actor D as Doctor
    actor T as Lab technician
    participant UI as React UI :5173
    participant PS as patient-service :8081
    participant AS as appointment-service :8082
    participant RS as prescription-service :8083
    participant LS as laboratory-service :8084
    participant SOAP as legacy SOAP :8085

    R->>UI: Register patient
    UI->>PS: POST /api/patients
    PS-->>UI: 201 Created (patient)
    R->>UI: Schedule appointment
    UI->>AS: POST /api/appointments
    AS->>PS: GET /api/patients/{id}
    PS-->>AS: 200 patient
    AS->>AS: check doctor overlap
    AS-->>UI: 201 Created (SCHEDULED)
    D->>UI: Open patient record
    UI->>PS: GET /api/patients/{id}
    UI->>AS: GET /api/appointments?patientId=
    UI->>RS: GET /api/prescriptions?patientId=
    UI->>LS: GET /api/analyses?patientId=
    D->>UI: Create prescription (2 medications)
    UI->>RS: POST /api/prescriptions
    RS->>PS: GET /api/patients/{id}
    RS-->>UI: 201 Created
    D->>UI: Request lab analysis (GLUCOSE)
    UI->>RS: POST /api/prescriptions/{id}/lab-requests
    RS->>LS: POST /api/analyses
    LS->>PS: GET /api/patients/{id}
    LS->>RS: GET /api/prescriptions/{id}
    LS->>LS: save analysis REQUESTED (Saga step 1)
    LS->>SOAP: SOAP submitAnalysisRequest
    SOAP-->>LS: submitAnalysisResponse (LEG-2026-0001, RECEIVED)
    LS->>LS: save legacyRequestId
    LS-->>RS: 201 Created (analysis)
    RS-->>UI: 201 Created
    T->>UI: Start analysis
    UI->>LS: POST /api/analyses/{id}/start
    LS->>SOAP: SOAP getAnalysisStatus
    SOAP-->>LS: RECEIVED / PROCESSING
    LS-->>UI: 200 IN_PROGRESS
    T->>UI: Fetch result (after ~5 s)
    UI->>LS: POST /api/analyses/{id}/fetch-result
    LS->>SOAP: SOAP getAnalysisResult
    SOAP-->>LS: result 92 mg/dL, 70-110 mg/dL
    LS->>LS: save result, status COMPLETED
    LS-->>UI: 200 COMPLETED
    D->>UI: Validate result
    UI->>LS: POST /api/analyses/{id}/validate
    LS-->>UI: 200 VALIDATED (validatedBy = doctor)
    D->>UI: Retrieve result
    UI->>LS: GET /api/analyses/{id}
    LS-->>UI: 200 result available to doctors
```

## 2. SOAP failure and Saga compensation

```mermaid
sequenceDiagram
    autonumber
    actor D as Doctor
    participant LS as laboratory-service :8084
    participant DB as hospital_lab
    participant SOAP as legacy SOAP :8085 (stopped or timeout)

    D->>LS: POST /api/analyses {patientId, prescriptionId, analysisCode: CBC}
    LS->>LS: validate patient (patient-service) and prescription (prescription-service)
    LS->>DB: INSERT analysis status = REQUESTED
    LS->>SOAP: SOAP submitAnalysisRequest
    alt TCP connection refused / read timeout
        SOAP--xLS: WebServiceException / timeout
        LS->>DB: UPDATE analysis status = CANCELLED, notes = "Compensated: ..."
        LS-->>D: 502 Bad Gateway {message: "... Saga compensated: analysis #18 is CANCELLED."}
    else SOAP InvalidRequestFault (unknown code)
        SOAP-->>LS: SOAP Fault InvalidRequestFault (UNKNOWN_ANALYSIS_CODE)
        LS->>DB: UPDATE analysis status = CANCELLED
        LS-->>D: 400 Bad Request {message: "Legacy laboratory system rejected the request ..."}
    end
```

## 3. Result not ready yet (ResultNotAvailableFault)

```mermaid
sequenceDiagram
    actor T as Lab technician
    participant LS as laboratory-service :8084
    participant SOAP as legacy SOAP :8085

    T->>LS: POST /api/analyses/{id}/fetch-result (too early)
    LS->>SOAP: SOAP getAnalysisResult(requestId)
    SOAP-->>LS: SOAP Fault ResultNotAvailableFault (status PROCESSING)
    LS-->>T: 409 Conflict "Result not ready yet ..."
    Note over T,SOAP: wait a few seconds
    T->>LS: POST /api/analyses/{id}/fetch-result
    LS->>SOAP: SOAP getAnalysisResult(requestId)
    SOAP-->>LS: result value, unit, range, interpretation
    LS-->>T: 200 COMPLETED
```

## 4. Appointment conflict

```mermaid
sequenceDiagram
    actor R as Receptionist
    participant AS as appointment-service :8082
    participant PS as patient-service :8081

    R->>AS: POST /api/appointments {doctorId 1, 2027-02-10T09:15, 30 min}
    AS->>PS: GET /api/patients/{id}
    PS-->>AS: 200 OK
    AS->>AS: find active appointments of doctor 1 overlapping [09:15, 09:45)
    AS-->>R: 409 Conflict "Doctor ... is not available: overlap with appointment ..."
```
