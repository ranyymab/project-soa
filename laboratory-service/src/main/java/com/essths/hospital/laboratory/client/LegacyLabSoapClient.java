package com.essths.hospital.laboratory.client;

import com.essths.hospital.legacy.contract.Dto.AnalysisResultResponse;
import com.essths.hospital.legacy.contract.Dto.AnalysisStatusResponse;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisResponse;

/**
 * SOAP client contract used by laboratory-service.
 */
public interface LegacyLabSoapClient {

    SubmitAnalysisResponse submitAnalysisRequest(String patientRef, String prescriptionRef, String analysisCode, String requestedBy);

    AnalysisStatusResponse getAnalysisStatus(String legacyRequestId);

    AnalysisResultResponse getAnalysisResult(String legacyRequestId);
}
