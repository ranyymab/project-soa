package com.essths.hospital.appointment.service;

import com.essths.hospital.appointment.model.Appointment;
import com.essths.hospital.appointment.model.AppointmentRequest;
import com.essths.hospital.appointment.model.Doctor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Business contract for appointments.
 */
public interface AppointmentService {

    List<Appointment> list(Long doctorId, Long patientId, Appointment.Status status, LocalDate date);

    Appointment get(Long id);

    Appointment create(AppointmentRequest request);

    Appointment update(Long id, AppointmentRequest request);

    Appointment changeStatus(Long id, Appointment.Status target);

    Appointment cancel(Long id);

    Map<String, Object> availability(Long doctorId, LocalDateTime dateTime, Integer durationMinutes, Long excludeId);

    List<Doctor> doctors();

    Doctor createDoctor(Doctor doctor);
}
