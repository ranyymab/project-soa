package com.essths.hospital.laboratory.client;

import com.essths.hospital.common.client.RestClient;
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
import jakarta.xml.ws.BindingProvider;
import jakarta.xml.ws.Service;
import jakarta.xml.ws.WebServiceException;

import javax.xml.namespace.QName;
import java.net.URI;
import java.util.Map;
import java.util.logging.Logger;

/**
 * Real JAX-WS SOAP client (JAX-WS RI / Metro) to the legacy laboratory service.
 * The client builds the port from the WSDL published at
 * http://127.0.0.1:8085/legacy-lab?wsdl and sends SOAP 1.1 XML messages.
 */
public class LegacyLabSoapClientImpl implements LegacyLabSoapClient {

    private static final Logger LOG = Logger.getLogger(LegacyLabSoapClientImpl.class.getName());

    private static final String SERVICE_URL = RestClient.baseUrl("LEGACY_SOAP_URL", "http://127.0.0.1:8085/legacy-lab");
    private static final String WSDL_URL = SERVICE_URL + "?wsdl";
    private static final String NS = LegacyLabService.NS;

    private LegacyLabService port() {
        try {
            // WSDL contract snapshot shipped in the classpath (/wsdl/legacy-lab.wsdl).
            // The endpoint address is overridden with LEGACY_SOAP_URL, so the service stays configurable.
            java.net.URL wsdl = LegacyLabSoapClientImpl.class.getResource("/wsdl/legacy-lab.wsdl");
            if (wsdl == null) {
                throw new IllegalStateException("WSDL contract /wsdl/legacy-lab.wsdl not found on classpath");
            }
            Service service = Service.create(wsdl, new QName(NS, "LegacyLabService"));
            LegacyLabService port = service.getPort(new QName(NS, "LegacyLabServicePort"), LegacyLabService.class);
            Map<String, Object> ctx = ((BindingProvider) port).getRequestContext();
            ctx.put("com.sun.xml.ws.connect.timeout", (int) timeout("SOAP_CONNECT_TIMEOUT_MS", 3000));
            ctx.put("com.sun.xml.ws.request.timeout", (int) timeout("SOAP_READ_TIMEOUT_MS", 5000));
            ctx.put(BindingProvider.ENDPOINT_ADDRESS_PROPERTY, SERVICE_URL);
            return port;
        } catch (Exception e) {
            throw new SoapIntegrationException(SoapIntegrationException.Kind.UNAVAILABLE, "SOAP_UNAVAILABLE",
                    "Legacy SOAP laboratory service is unavailable (WSDL not reachable at " + WSDL_URL + ")");
        }
    }

    private static long timeout(String env, long def) {
        String v = System.getenv(env);
        if (v == null || v.isBlank()) {
            return def;
        }
        try {
            return Long.parseLong(v.trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    @Override
    public SubmitAnalysisResponse submitAnalysisRequest(String patientRef, String prescriptionRef, String analysisCode, String requestedBy) {
        try {
            return port().submitAnalysisRequest(new SubmitAnalysisRequest(patientRef, prescriptionRef, analysisCode, requestedBy));
        } catch (InvalidRequestFault e) {
            throw fault(e.getFaultInfo());
        } catch (LegacySystemFault e) {
            throw fault(e.getFaultInfo());
        } catch (SoapIntegrationException e) {
            throw e;
        } catch (Exception e) {
            throw unavailable("submitAnalysisRequest", e);
        }
    }

    @Override
    public AnalysisStatusResponse getAnalysisStatus(String legacyRequestId) {
        try {
            return port().getAnalysisStatus(legacyRequestId);
        } catch (RequestNotFoundFault e) {
            throw fault(e.getFaultInfo());
        } catch (SoapIntegrationException e) {
            throw e;
        } catch (Exception e) {
            throw unavailable("getAnalysisStatus", e);
        }
    }

    @Override
    public AnalysisResultResponse getAnalysisResult(String legacyRequestId) {
        try {
            return port().getAnalysisResult(legacyRequestId);
        } catch (RequestNotFoundFault e) {
            throw fault(e.getFaultInfo());
        } catch (ResultNotAvailableFault e) {
            throw fault(e.getFaultInfo());
        } catch (SoapIntegrationException e) {
            throw e;
        } catch (Exception e) {
            throw unavailable("getAnalysisResult", e);
        }
    }

    private static SoapIntegrationException fault(FaultDetail detail) {
        String code = detail == null ? "SOAP_FAULT" : String.valueOf(detail.code);
        String message = detail == null ? "SOAP fault" : detail.message;
        return new SoapIntegrationException(SoapIntegrationException.Kind.FAULT, code, message);
    }

    private static SoapIntegrationException unavailable(String operation, Exception e) {
        if (e instanceof WebServiceException && e.getCause() == null) {
            LOG.warning("SOAP " + operation + " failed: " + e.getMessage());
            return new SoapIntegrationException(SoapIntegrationException.Kind.UNAVAILABLE, "SOAP_UNAVAILABLE",
                    "Legacy SOAP laboratory service is unavailable or timed out (" + e.getClass().getSimpleName() + ")");
        }
        LOG.warning("SOAP " + operation + " failed: " + e);
        return new SoapIntegrationException(SoapIntegrationException.Kind.UNAVAILABLE, "SOAP_UNAVAILABLE",
                "Legacy SOAP laboratory service is unavailable or timed out (" + e.getClass().getSimpleName() + ")");
    }
}
