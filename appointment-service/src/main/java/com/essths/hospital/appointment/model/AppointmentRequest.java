package com.essths.hospital.appointment.model;

import java.time.LocalDateTime;

/**
 * Input body for creating or updating an appointment.
 */
public class AppointmentRequest {
    public Long patientId;
    public Long doctorId;
    public LocalDateTime dateTime;
    public Integer durationMinutes;
    public String reason;
}
