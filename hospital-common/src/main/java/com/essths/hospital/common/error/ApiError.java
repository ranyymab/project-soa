package com.essths.hospital.common.error;

import java.time.Instant;

/**
 * Common JSON error body returned by every REST service.
 */
public class ApiError {
    public String timestamp;
    public int status;
    public String error;
    public String message;
    public String path;

    public ApiError() {
    }

    public ApiError(int status, String error, String message, String path) {
        this.timestamp = Instant.now().toString();
        this.status = status;
        this.error = error;
        this.message = message;
        this.path = path;
    }
}
