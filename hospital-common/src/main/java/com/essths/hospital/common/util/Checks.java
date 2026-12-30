package com.essths.hospital.common.util;

import com.essths.hospital.common.error.BadRequestException;

/**
 * Simple input validation helpers (return 400 with a clear message).
 */
public final class Checks {

    private Checks() {
    }

    public static String required(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException("Field '" + field + "' is required");
        }
        return value.trim();
    }

    public static <T> T require(T value, String field) {
        if (value == null) {
            throw new BadRequestException("Field '" + field + "' is required");
        }
        return value;
    }

    public static String optional(String value) {
        return value == null ? null : value.trim();
    }
}
