package com.essths.hospital.legacy.service;

import com.essths.hospital.legacy.contract.Dto.AnalysisResultResponse;
import com.essths.hospital.legacy.contract.Dto.AnalysisStatusResponse;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisRequest;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisResponse;
import com.essths.hospital.legacy.contract.Fault.FaultDetail;
import com.essths.hospital.legacy.contract.Fault.InvalidRequestFault;
import com.essths.hospital.legacy.contract.Fault.LegacySystemFault;
import com.essths.hospital.legacy.contract.Fault.RequestNotFoundFault;
import com.essths.hospital.legacy.contract.Fault.ResultNotAvailableFault;
import com.essths.hospital.legacy.contract.LegacyLabService;
import com.essths.hospital.legacy.model.LegacyLabRequest;
import com.essths.hospital.legacy.repository.LegacyLabRepository;
import jakarta.jws.WebService;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.Set;
import java.util.logging.Logger;

/**
 * Simulated legacy laboratory information system.
 * <p>
 * The system receives a request, needs a few seconds of simulated processing,
 * then exposes a simulated result. All data is fictional demonstration data.
 */
@WebService(endpointInterface = "com.essths.hospital.legacy.contract.LegacyLabService",
        serviceName = "LegacyLabService",
        portName = "LegacyLabServicePort",
        targetNamespace = LegacyLabService.NS)
public class LegacyLabServiceImpl implements LegacyLabService {

    private static final Logger LOG = Logger.getLogger(LegacyLabServiceImpl.class.getName());

    /** Processing time in seconds before a result is available. */
    private static final long PROCESSING_SECONDS = Long.parseLong(
            System.getProperty("legacy.processing.seconds",
                    System.getenv("LEGACY_PROCESSING_SECONDS") == null ? "5" : System.getenv("LEGACY_PROCESSING_SECONDS")));

    private static final Set<String> CATALOG = Set.of("CBC", "GLUCOSE", "CHOLESTEROL");

    private static final Map<String, String[]> SIMULATED = Map.of(
            "CBC", new String[]{"13.8", "g/dL (haemoglobin)", "12.0 - 16.0 g/dL", "9.2", "g/dL (haemoglobin)", "12.0 - 16.0 g/dL"},
            "GLUCOSE", new String[]{"92", "mg/dL (fasting glucose)", "70 - 110 mg/dL", "98", "mg/dL (fasting glucose)", "70 - 110 mg/dL"},
            "CHOLESTEROL", new String[]{"185", "mg/dL (total cholesterol)", "< 200 mg/dL", "192", "mg/dL (total cholesterol)", "< 200 mg/dL"}
    );

    private final LegacyLabRepository repository = new LegacyLabRepository();

    @Override
    public SubmitAnalysisResponse submitAnalysisRequest(SubmitAnalysisRequest request)
            throws InvalidRequestFault, LegacySystemFault {
        try {
            if (request == null || isBlank(request.patientRef)) {
                throw new InvalidRequestFault(new FaultDetail(400, "INVALID_REQUEST", "patientRef is required"));
            }
            if (isBlank(request.analysisCode)) {
                throw new InvalidRequestFault(new FaultDetail(400, "INVALID_REQUEST", "analysisCode is required"));
            }
            String code = request.analysisCode.trim().toUpperCase();
            if (!CATALOG.contains(code)) {
                throw new InvalidRequestFault(new FaultDetail(400, "UNKNOWN_ANALYSIS_CODE",
                        "Unknown analysis code '" + request.analysisCode + "'. Supported: CBC, GLUCOSE, CHOLESTEROL"));
            }
            LegacyLabRequest entity = new LegacyLabRequest();
            entity.setPatientRef(request.patientRef.trim());
            entity.setPrescriptionRef(isBlank(request.prescriptionRef) ? null : request.prescriptionRef.trim());
            entity.setAnalysisCode(code);
            entity.setRequestedBy(isBlank(request.requestedBy) ? "hospital-system" : request.requestedBy.trim());
            entity.setSubmittedAt(LocalDateTime.now());
            LegacyLabRequest saved = repository.create(entity);
            LOG.info("SOAP submitAnalysisRequest -> " + saved.getRequestId() + " (" + code + ")");

            SubmitAnalysisResponse response = new SubmitAnalysisResponse();
            response.requestId = saved.getRequestId();
            response.status = "RECEIVED";
            response.message = "Analysis request accepted by the legacy laboratory system";
            response.receivedAt = saved.getSubmittedAt().toString();
            return response;
        } catch (InvalidRequestFault e) {
            throw e;
        } catch (RuntimeException e) {
            LOG.severe("SOAP submitAnalysisRequest failed: " + e);
            throw new LegacySystemFault(new FaultDetail(500, "LEGACY_SYSTEM_ERROR", "Legacy laboratory system error"));
        }
    }

    @Override
    public AnalysisStatusResponse getAnalysisStatus(String requestId) throws RequestNotFoundFault {
        LegacyLabRequest req = findOrFail(requestId);
        String status = statusOf(req, LocalDateTime.now());
        AnalysisStatusResponse response = new AnalysisStatusResponse();
        response.requestId = req.getRequestId();
        response.status = status;
        response.message = switch (status) {
            case "RECEIVED" -> "Request received by the legacy system, waiting for the analyser";
            case "PROCESSING" -> "The analyser is processing the sample";
            default -> "Analysis completed, the result is available";
        };
        return response;
    }

    @Override
    public AnalysisResultResponse getAnalysisResult(String requestId)
            throws RequestNotFoundFault, ResultNotAvailableFault {
        LegacyLabRequest req = findOrFail(requestId);
        LocalDateTime now = LocalDateTime.now();
        String status = statusOf(req, now);
        if (!"COMPLETED".equals(status)) {
            throw new ResultNotAvailableFault(new FaultDetail(409, "RESULT_NOT_AVAILABLE",
                    "Result for " + req.getRequestId() + " is not ready (status " + status + "). Retry in a few seconds."));
        }
        if (req.getResultValue() == null) {
            generateResult(req);
            req = repository.update(req);
            LOG.info("SOAP getAnalysisResult -> result produced for " + req.getRequestId());
        }
        AnalysisResultResponse response = new AnalysisResultResponse();
        response.requestId = req.getRequestId();
        response.analysisCode = req.getAnalysisCode();
        response.status = "COMPLETED";
        response.resultValue = req.getResultValue();
        response.unit = req.getUnit();
        response.referenceRange = req.getReferenceRange();
        response.interpretation = req.getInterpretation();
        response.completedAt = req.getCompletedAt().toString();
        return response;
    }

    private LegacyLabRequest findOrFail(String requestId) throws RequestNotFoundFault {
        if (isBlank(requestId)) {
            throw new RequestNotFoundFault(new FaultDetail(404, "REQUEST_NOT_FOUND", "requestId is required"));
        }
        LegacyLabRequest req = repository.findByRequestId(requestId.trim());
        if (req == null) {
            throw new RequestNotFoundFault(new FaultDetail(404, "REQUEST_NOT_FOUND",
                    "No analysis request with id '" + requestId + "'"));
        }
        return req;
    }

    private String statusOf(LegacyLabRequest req, LocalDateTime now) {
        long seconds = Duration.between(req.getSubmittedAt(), now).getSeconds();
        if (seconds < 1) {
            return "RECEIVED";
        }
        if (seconds < PROCESSING_SECONDS) {
            return "PROCESSING";
        }
        return "COMPLETED";
    }

    private void generateResult(LegacyLabRequest req) {
        String[] values = SIMULATED.get(req.getAnalysisCode());
        int variant = Math.abs(req.getRequestId().hashCode()) % 2;
        req.setResultValue(values[variant * 3]);
        req.setUnit(values[variant * 3 + 1]);
        req.setReferenceRange(values[variant * 3 + 2]);
        req.setInterpretation("Within reference range");
        req.setCompletedAt(req.getSubmittedAt().plusSeconds(PROCESSING_SECONDS));
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
