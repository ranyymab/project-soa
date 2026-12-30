package com.essths.hospital.common.error;

public class ServiceUnavailableException extends ApiException {
    public ServiceUnavailableException(String message) {
        super(502, "Bad Gateway", message);
    }
}
