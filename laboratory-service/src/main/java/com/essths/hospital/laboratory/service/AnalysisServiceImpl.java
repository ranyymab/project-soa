package com.essths.hospital.laboratory.service;

import com.essths.hospital.common.client.RestClient;
import com.essths.hospital.common.error.ApiException;
import com.essths.hospital.common.error.BadRequestException;
import com.essths.hospital.common.error.ConflictException;
import com.essths.hospital.common.error.NotFoundException;
import com.essths.hospital.common.error.ServiceUnavailableException;
import com.essths.hospital.common.util.Checks;
import com.essths.hospital.legacy.contract.Dto.AnalysisResultResponse;
import com.essths.hospital.legacy.contract.Dto.AnalysisStatusResponse;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisResponse;
import com.essths.hospital.laboratory.client.LegacyLabSoapClient;
import com.essths.hospital.laboratory.client.LegacyLabSoapClientImpl;
import com.essths.hospital.laboratory.client.SoapIntegrationException;
import com.essths.hospital.laboratory.model.Analysis;
import com.essths.hospital.laboratory.model.AnalysisRequest;
import com.essths.hospital.laboratory.repository.AnalysisRepository;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Laboratory business logic with the REST -> SOAP integration and a simple Saga:
 * 1. the analysis is saved locally as REQUESTED,
 * 2. the legacy SOAP service is called (submitAnalysisRequest),
 * 3. if the SOAP call fails, the local record is compensated (CANCELLED) and the REST caller gets 502
 *    (or 400 when the SOAP service reports an InvalidRequestFault).
 */
public class AnalysisServiceImpl implements AnalysisService {

    private static final String PATIENT_SERVICE = RestClient.baseUrl("PATIENT_SERVICE_URL", "http://127.0.0.1:8081");
    private static final String PRESCRIPTION_SERVICE = RestClient.baseUrl("PRESCRIPTION_SERVICE_URL", "http://127.0.0.1:8083");

    private static final Map<String, String> CATALOG = new LinkedHashMap<>();

    static {
        CATALOG.put("CBC", "Complete Blood Count");
        CATALOG.put("GLUCOSE", "Fasting Blood Glucose");
        CATALOG.put("CHOLESTEROL", "Total Cholesterol");
    }

    private final AnalysisRepository repository = new AnalysisRepository();
    private final LegacyLabSoapClient soap = new LegacyLabSoapClientImpl();

    @Override
    public List<Analysis> list(String status, Long patientId) {
        Analysis.Status st = null;
        if (status != null && !status.isBlank()) {
            try {
                st = Analysis.Status.valueOf(status.trim().toUpperCase());
            } catch (IllegalArgumentException e) {
                throw new BadRequestException("status must be REQUESTED, IN_PROGRESS, COMPLETED, VALIDATED or CANCELLED");
            }
        }
        return repository.findAll(st, patientId);
    }

    @Override
    public Analysis get(Long id) {
        Analysis a = repository.findById(id);
        if (a == null) {
            throw new NotFoundException("Analysis " + id + " not found");
        }
        return a;
    }

    @Override
    public Analysis create(AnalysisRequest req) {
        if (req == null) {
            throw new BadRequestException("Analysis body is required");
        }
        Checks.require(req.patientId, "patientId");
        String code = Checks.required(req.analysisCode, "analysisCode").toUpperCase();

        // 1. Verify the patient in patient-service (REST).
        JsonNode patient = RestClient.get(PATIENT_SERVICE + "/api/patients/" + req.patientId);
        if (patient == null) {
            throw new NotFoundException("Patient " + req.patientId + " does not exist (patient-service)");
        }
        if (patient.has("active") && !patient.get("active").asBoolean()) {
            throw new BadRequestException("Patient " + req.patientId + " is inactive");
        }
        String patientName = (patient.path("firstName").asText("") + " " + patient.path("lastName").asText("")).trim();

        // 2. Verify the prescription in prescription-service when provided (REST).
        if (req.prescriptionId != null) {
            JsonNode prescription = RestClient.get(PRESCRIPTION_SERVICE + "/api/prescriptions/" + req.prescriptionId);
            if (prescription == null) {
                throw new NotFoundException("Prescription " + req.prescriptionId + " does not exist (prescription-service)");
            }
            if (prescription.has("patientId") && prescription.get("patientId").asLong() != req.patientId) {
                throw new BadRequestException("Prescription " + req.prescriptionId + " does not belong to patient " + req.patientId);
            }
        }

        // 3. Local step of the Saga: store the analysis as REQUESTED.
        Analysis a = new Analysis();
        a.setPatientId(req.patientId);
        a.setPatientName(patientName);
        a.setPrescriptionId(req.prescriptionId);
        a.setAnalysisCode(code);
        a.setAnalysisName(CATALOG.getOrDefault(code, "Laboratory analysis"));
        a.setRequestedBy(req.requestedBy == null || req.requestedBy.isBlank() ? "Hospital user" : req.requestedBy.trim());
        a.setNotes(Checks.optional(req.notes));
        a.setStatus(Analysis.Status.REQUESTED);
        a.setCreatedAt(LocalDateTime.now());
        Analysis saved = repository.save(a);

        // 4. Remote step: submit the request to the legacy SOAP laboratory service.
        try {
            SubmitAnalysisResponse response = soap.submitAnalysisRequest(
                    String.valueOf(req.patientId),
                    req.prescriptionId == null ? null : String.valueOf(req.prescriptionId),
                    code,
                    saved.getRequestedBy());
            saved.setLegacyRequestId(response.requestId);
            saved.setLegacyStatus(response.status);
            saved.setUpdatedAt(LocalDateTime.now());
            if (!response.message.isEmpty()) {
                saved.setNotes((saved.getNotes() == null ? "" : saved.getNotes() + " | ") + response.message);
            }
            return repository.update(saved);
        } catch (SoapIntegrationException e) {
            // 5. Compensation step: cancel the local request.
            saved.setStatus(Analysis.Status.CANCELLED);
            saved.setNotes("Compensated: " + e.getMessage());
            saved.setUpdatedAt(LocalDateTime.now());
            repository.update(saved);
            if (e.getKind() == SoapIntegrationException.Kind.FAULT) {
                if ("INVALID_REQUEST".equals(e.getFaultCode()) || "UNKNOWN_ANALYSIS_CODE".equals(e.getFaultCode())) {
                    throw new BadRequestException("Legacy laboratory system rejected the request (" + e.getFaultCode() + "): " + e.getMessage());
                }
                throw new ServiceUnavailableException("Legacy laboratory system fault (" + e.getFaultCode() + "): " + e.getMessage()
                        + ". Analysis #" + saved.getId() + " was compensated (CANCELLED).");
            }
            throw new ServiceUnavailableException("SOAP service unavailable: " + e.getMessage()
                    + ". Saga compensated: analysis #" + saved.getId() + " is CANCELLED.");
        }
    }

    @Override
    public Analysis start(Long id) {
        Analysis a = get(id);
        if (a.getStatus() != Analysis.Status.REQUESTED) {
            throw new ConflictException("Analysis " + id + " is " + a.getStatus() + "; only REQUESTED analyses can be started");
        }
        if (a.getLegacyRequestId() == null) {
            throw new ConflictException("Analysis " + id + " has no legacy request id");
        }
        try {
            AnalysisStatusResponse st = soap.getAnalysisStatus(a.getLegacyRequestId());
            a.setLegacyStatus(st.status);
            a.setStatus(Analysis.Status.IN_PROGRESS);
            a.setUpdatedAt(LocalDateTime.now());
            return repository.update(a);
        } catch (SoapIntegrationException e) {
            throw translate(e);
        }
    }

    @Override
    public Analysis fetchResult(Long id) {
        Analysis a = get(id);
        if (a.getStatus() != Analysis.Status.IN_PROGRESS) {
            throw new ConflictException("Analysis " + id + " is " + a.getStatus() + "; start the analysis (IN_PROGRESS) before fetching the result");
        }
        if (a.getLegacyRequestId() == null) {
            throw new ConflictException("Analysis " + id + " has no legacy request id");
        }
        try {
            AnalysisResultResponse res = soap.getAnalysisResult(a.getLegacyRequestId());
            a.setResultValue(res.resultValue);
            a.setResultUnit(res.unit);
            a.setReferenceRange(res.referenceRange);
            a.setInterpretation(res.interpretation);
            a.setLegacyStatus(res.status);
            a.setResultAt(LocalDateTime.now());
            a.setStatus(Analysis.Status.COMPLETED);
            a.setUpdatedAt(LocalDateTime.now());
            return repository.update(a);
        } catch (SoapIntegrationException e) {
            if (e.getKind() == SoapIntegrationException.Kind.FAULT && "RESULT_NOT_AVAILABLE".equals(e.getFaultCode())) {
                a.setLegacyStatus("PROCESSING");
                a.setUpdatedAt(LocalDateTime.now());
                repository.update(a);
                throw new ConflictException("Result not ready yet: " + e.getMessage());
            }
            throw translate(e);
        }
    }

    @Override
    public Analysis validate(Long id, String validatedBy) {
        Analysis a = get(id);
        if (a.getStatus() != Analysis.Status.COMPLETED) {
            throw new ConflictException("Analysis " + id + " is " + a.getStatus() + "; only COMPLETED analyses can be validated");
        }
        a.setStatus(Analysis.Status.VALIDATED);
        a.setValidatedBy(validatedBy == null || validatedBy.isBlank() ? "Doctor" : validatedBy.trim());
        a.setValidatedAt(LocalDateTime.now());
        a.setUpdatedAt(LocalDateTime.now());
        return repository.update(a);
    }

    @Override
    public Analysis cancel(Long id) {
        Analysis a = get(id);
        if (a.getStatus() != Analysis.Status.REQUESTED && a.getStatus() != Analysis.Status.IN_PROGRESS) {
            throw new ConflictException("Analysis " + id + " is " + a.getStatus() + " and cannot be cancelled");
        }
        a.setStatus(Analysis.Status.CANCELLED);
        a.setUpdatedAt(LocalDateTime.now());
        return repository.update(a);
    }

    @Override
    public Analysis update(Long id, AnalysisRequest req) {
        Analysis a = get(id);
        if (req == null) {
            throw new BadRequestException("Analysis body is required");
        }
        if (req.notes != null) {
            a.setNotes(req.notes.trim());
        }
        if (req.status != null && !req.status.isBlank()) {
            String target = req.status.trim().toUpperCase();
            switch (target) {
                case "CANCELLED" -> a = cancel(id);
                case "VALIDATED" -> a = validate(id, req.validatedBy);
                case "IN_PROGRESS" -> a = start(id);
                case "COMPLETED" -> a = fetchResult(id);
                default -> throw new BadRequestException("Unsupported status transition to " + target);
            }
        } else {
            a.setUpdatedAt(LocalDateTime.now());
            a = repository.update(a);
        }
        return a;
    }

    @Override
    public void delete(Long id) {
        get(id);
        repository.delete(id);
    }

    @Override
    public List<Map<String, String>> catalog() {
        return CATALOG.entrySet().stream()
                .map(e -> Map.of("code", e.getKey(), "name", e.getValue()))
                .toList();
    }

    private ApiException translate(SoapIntegrationException e) {
        if (e.getKind() == SoapIntegrationException.Kind.FAULT) {
            if ("REQUEST_NOT_FOUND".equals(e.getFaultCode())) {
                return new ConflictException("Legacy laboratory system: " + e.getMessage());
            }
            return new ConflictException("Legacy laboratory system fault (" + e.getFaultCode() + "): " + e.getMessage());
        }
        return new ServiceUnavailableException("SOAP service unavailable: " + e.getMessage());
    }
}
