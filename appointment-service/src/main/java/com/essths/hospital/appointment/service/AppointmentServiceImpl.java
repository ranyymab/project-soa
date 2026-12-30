package com.essths.hospital.appointment.service;

import com.essths.hospital.appointment.model.Appointment;
import com.essths.hospital.appointment.model.AppointmentRequest;
import com.essths.hospital.appointment.model.Doctor;
import com.essths.hospital.appointment.repository.AppointmentRepository;
import com.essths.hospital.common.client.RestClient;
import com.essths.hospital.common.error.BadRequestException;
import com.essths.hospital.common.error.ConflictException;
import com.essths.hospital.common.error.NotFoundException;
import com.essths.hospital.common.util.Checks;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class AppointmentServiceImpl implements AppointmentService {

    private static final String PATIENT_SERVICE = RestClient.baseUrl("PATIENT_SERVICE_URL", "http://127.0.0.1:8081");
    private static final int DEFAULT_DURATION = 30;

    private final AppointmentRepository repository = new AppointmentRepository();

    @Override
    public List<Appointment> list(Long doctorId, Long patientId, Appointment.Status status, LocalDate date) {
        return repository.findAll(doctorId, patientId, status, date);
    }

    @Override
    public Appointment get(Long id) {
        Appointment a = repository.findById(id);
        if (a == null) {
            throw new NotFoundException("Appointment " + id + " not found");
        }
        return a;
    }

    @Override
    public Appointment create(AppointmentRequest req) {
        Validated v = validate(req, null);
        Appointment a = new Appointment();
        a.setPatientId(v.patientId);
        a.setPatientName(v.patientName);
        a.setDoctorId(v.doctor.getId());
        a.setDoctorName(v.doctor.getFullName());
        a.setSpecialty(v.doctor.getSpecialty());
        a.setDateTime(req.dateTime);
        a.setDurationMinutes(v.duration);
        a.setReason(Checks.optional(req.reason));
        a.setStatus(Appointment.Status.SCHEDULED);
        a.setCreatedAt(LocalDateTime.now());
        return repository.save(a);
    }

    @Override
    public Appointment update(Long id, AppointmentRequest req) {
        Appointment a = get(id);
        if (a.getStatus() == Appointment.Status.CANCELLED || a.getStatus() == Appointment.Status.COMPLETED) {
            throw new ConflictException("Appointment " + id + " is " + a.getStatus() + " and cannot be modified");
        }
        Validated v = validate(req, id);
        a.setPatientId(v.patientId);
        a.setPatientName(v.patientName);
        a.setDoctorId(v.doctor.getId());
        a.setDoctorName(v.doctor.getFullName());
        a.setSpecialty(v.doctor.getSpecialty());
        a.setDateTime(req.dateTime);
        a.setDurationMinutes(v.duration);
        a.setReason(Checks.optional(req.reason));
        a.setUpdatedAt(LocalDateTime.now());
        return repository.update(a);
    }

    @Override
    public Appointment changeStatus(Long id, Appointment.Status target) {
        Appointment a = get(id);
        boolean allowed = switch (target) {
            case CONFIRMED -> a.getStatus() == Appointment.Status.SCHEDULED;
            case COMPLETED -> a.getStatus() == Appointment.Status.SCHEDULED || a.getStatus() == Appointment.Status.CONFIRMED;
            default -> false;
        };
        if (!allowed) {
            throw new ConflictException("Cannot move appointment " + id + " from " + a.getStatus() + " to " + target);
        }
        a.setStatus(target);
        a.setUpdatedAt(LocalDateTime.now());
        return repository.update(a);
    }

    @Override
    public Appointment cancel(Long id) {
        Appointment a = get(id);
        if (a.getStatus() == Appointment.Status.CANCELLED) {
            throw new ConflictException("Appointment " + id + " is already cancelled");
        }
        if (a.getStatus() == Appointment.Status.COMPLETED) {
            throw new ConflictException("Completed appointment " + id + " cannot be cancelled");
        }
        a.setStatus(Appointment.Status.CANCELLED);
        a.setUpdatedAt(LocalDateTime.now());
        return repository.update(a);
    }

    @Override
    public Map<String, Object> availability(Long doctorId, LocalDateTime dateTime, Integer durationMinutes, Long excludeId) {
        if (doctorId == null || dateTime == null) {
            throw new BadRequestException("doctorId and dateTime are required");
        }
        Doctor doctor = repository.findDoctor(doctorId);
        if (doctor == null) {
            throw new NotFoundException("Doctor " + doctorId + " not found");
        }
        int duration = durationMinutes == null ? DEFAULT_DURATION : durationMinutes;
        List<Appointment> conflicts = repository.findConflicts(doctorId, dateTime, dateTime.plusMinutes(duration), excludeId);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("doctorId", doctorId);
        result.put("dateTime", dateTime.toString());
        result.put("durationMinutes", duration);
        result.put("available", conflicts.isEmpty());
        result.put("conflicts", conflicts);
        return result;
    }

    @Override
    public List<Doctor> doctors() {
        return repository.findDoctors(true);
    }

    @Override
    public Doctor createDoctor(Doctor doctor) {
        if (doctor == null) {
            throw new BadRequestException("Doctor body is required");
        }
        doctor.setFirstName(Checks.required(doctor.getFirstName(), "firstName"));
        doctor.setLastName(Checks.required(doctor.getLastName(), "lastName"));
        doctor.setSpecialty(Checks.required(doctor.getSpecialty(), "specialty"));
        doctor.setActive(true);
        return repository.saveDoctor(doctor);
    }

    private static class Validated {
        Long patientId;
        String patientName;
        Doctor doctor;
        int duration;
    }

    private Validated validate(AppointmentRequest req, Long excludeId) {
        if (req == null) {
            throw new BadRequestException("Appointment body is required");
        }
        Checks.require(req.patientId, "patientId");
        Checks.require(req.doctorId, "doctorId");
        Checks.require(req.dateTime, "dateTime");
        if (req.dateTime.isBefore(LocalDateTime.now())) {
            throw new BadRequestException("dateTime must be in the future");
        }
        int duration = req.durationMinutes == null ? DEFAULT_DURATION : req.durationMinutes;
        if (duration < 10 || duration > 240) {
            throw new BadRequestException("durationMinutes must be between 10 and 240");
        }
        Doctor doctor = repository.findDoctor(req.doctorId);
        if (doctor == null || !doctor.isActive()) {
            throw new NotFoundException("Doctor " + req.doctorId + " not found or inactive");
        }
        // Service-to-service REST call: the patient must exist in patient-service.
        JsonNode patient = RestClient.get(PATIENT_SERVICE + "/api/patients/" + req.patientId);
        if (patient == null) {
            throw new NotFoundException("Patient " + req.patientId + " does not exist (patient-service)");
        }
        if (patient.has("active") && !patient.get("active").asBoolean()) {
            throw new BadRequestException("Patient " + req.patientId + " is inactive");
        }
        List<Appointment> conflicts = repository.findConflicts(doctor.getId(), req.dateTime,
                req.dateTime.plusMinutes(duration), excludeId);
        if (!conflicts.isEmpty()) {
            Appointment c = conflicts.get(0);
            throw new ConflictException("Doctor " + doctor.getFullName() + " is not available: overlap with appointment "
                    + c.getId() + " at " + c.getDateTime());
        }
        Validated v = new Validated();
        v.patientId = req.patientId;
        v.patientName = patient.path("firstName").asText("") + " " + patient.path("lastName").asText("");
        v.patientName = v.patientName.trim();
        v.doctor = doctor;
        v.duration = duration;
        return v;
    }
}
