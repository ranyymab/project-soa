package com.essths.hospital.laboratory.client;

/**
 * Raised when the SOAP call fails.
 * kind = UNAVAILABLE (network, timeout) or FAULT (SOAP fault with code/message).
 */
public class SoapIntegrationException extends RuntimeException {

    public enum Kind {
        UNAVAILABLE, FAULT
    }

    private final Kind kind;
    private final String faultCode;

    public SoapIntegrationException(Kind kind, String faultCode, String message) {
        super(message);
        this.kind = kind;
        this.faultCode = faultCode;
    }

    public Kind getKind() {
        return kind;
    }

    public String getFaultCode() {
        return faultCode;
    }
}
