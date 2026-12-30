package com.essths.hospital.common.error;

public class ConflictException extends ApiException {
    public ConflictException(String message) {
        super(409, "Conflict", message);
    }
}
