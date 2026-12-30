package com.essths.hospital.legacy.contract;

import com.essths.hospital.legacy.contract.Dto.AnalysisResultResponse;
import com.essths.hospital.legacy.contract.Dto.AnalysisStatusResponse;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisRequest;
import com.essths.hospital.legacy.contract.Dto.SubmitAnalysisResponse;
import com.essths.hospital.legacy.contract.Fault.InvalidRequestFault;
import com.essths.hospital.legacy.contract.Fault.LegacySystemFault;
import com.essths.hospital.legacy.contract.Fault.RequestNotFoundFault;
import com.essths.hospital.legacy.contract.Fault.ResultNotAvailableFault;
import jakarta.jws.WebMethod;
import jakarta.jws.WebParam;
import jakarta.jws.WebResult;
import jakarta.jws.WebService;

/**
 * SOAP contract of the simulated legacy hospital laboratory system.
 * Namespace: http://hospital.essths.tn/legacy/lab
 * <p>
 * Operations (document/literal wrapped):
 * - submitAnalysisRequest(submitAnalysisRequest) -> submitAnalysisResponse
 * - getAnalysisStatus(getAnalysisStatus/requestId) -> getAnalysisStatusResponse
 * - getAnalysisResult(getAnalysisResult/requestId) -> getAnalysisResultResponse
 */
@WebService(targetNamespace = LegacyLabService.NS, name = "LegacyLabService")
public interface LegacyLabService {

    String NS = "http://hospital.essths.tn/legacy/lab";

    @WebMethod(operationName = "submitAnalysisRequest")
    @WebResult(name = "submitAnalysisResponse", targetNamespace = NS)
    SubmitAnalysisResponse submitAnalysisRequest(
            @WebParam(name = "submitAnalysisRequest", targetNamespace = NS) SubmitAnalysisRequest request)
            throws InvalidRequestFault, LegacySystemFault;

    @WebMethod(operationName = "getAnalysisStatus")
    @WebResult(name = "getAnalysisStatusResponse", targetNamespace = NS)
    AnalysisStatusResponse getAnalysisStatus(
            @WebParam(name = "requestId", targetNamespace = "") String requestId)
            throws RequestNotFoundFault;

    @WebMethod(operationName = "getAnalysisResult")
    @WebResult(name = "getAnalysisResultResponse", targetNamespace = NS)
    AnalysisResultResponse getAnalysisResult(
            @WebParam(name = "requestId", targetNamespace = "") String requestId)
            throws RequestNotFoundFault, ResultNotAvailableFault;
}
