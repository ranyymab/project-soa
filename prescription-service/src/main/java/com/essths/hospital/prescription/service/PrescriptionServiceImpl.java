package com.essths.hospital.prescription.service;

import com.essths.hospital.common.client.RestClient;
import com.essths.hospital.common.error.BadRequestException;
import com.essths.hospital.common.error.ConflictException;
import com.essths.hospital.common.error.NotFoundException;
import com.essths.hospital.common.util.Checks;
import com.essths.hospital.prescription.model.Prescription;
import com.essths.hospital.prescription.model.PrescriptionItem;
import com.essths.hospital.prescription.model.PrescriptionRequest;
import com.essths.hospital.prescription.repository.PrescriptionRepository;
import com.fasterxml.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public class PrescriptionServiceImpl implements PrescriptionService {

    private static final String PATIENT_SERVICE = RestClient.baseUrl("PATIENT_SERVICE_URL", "http://127.0.0.1:8081");
    private final PrescriptionRepository repository = new PrescriptionRepository();

    @Override
    public List<Prescription> list(Long patientId, String q) {
        return repository.findAll(patientId, q);
    }

    @Override
    public Prescription get(Long id) {
        Prescription p = repository.findById(id);
        if (p == null) {
            throw new NotFoundException("Prescription " + id + " not found");
        }
        return p;
    }

    @Override
    public Prescription create(PrescriptionRequest req) {
        String patientName = validate(req);
        Prescription p = new Prescription();
        apply(req, patientName, p);
        p.setStatus(Prescription.Status.ACTIVE);
        p.setCreatedAt(LocalDateTime.now());
        return repository.save(p);
    }

    @Override
    public Prescription update(Long id, PrescriptionRequest req) {
        Prescription p = get(id);
        if (p.getStatus() == Prescription.Status.CANCELLED) {
            throw new ConflictException("Prescription " + id + " is cancelled and cannot be modified");
        }
        String patientName = validate(req);
        p.getItems().clear();
        apply(req, patientName, p);
        return repository.update(p);
    }

    @Override
    public void delete(Long id) {
        get(id);
        repository.delete(id);
    }

    @Override
    public Prescription cancel(Long id) {
        Prescription p = get(id);
        if (p.getStatus() == Prescription.Status.CANCELLED) {
            throw new ConflictException("Prescription " + id + " is already cancelled");
        }
        p.setStatus(Prescription.Status.CANCELLED);
        return repository.update(p);
    }

    private void apply(PrescriptionRequest req, String patientName, Prescription p) {
        p.setPatientId(req.patientId);
        p.setPatientName(patientName);
        p.setDoctorName(req.doctorName.trim());
        p.setIssuedAt(req.issuedAt == null ? LocalDate.now() : req.issuedAt);
        p.setNotes(Checks.optional(req.notes));
        for (PrescriptionRequest.Item it : req.items) {
            PrescriptionItem item = new PrescriptionItem();
            item.setMedicationName(it.medicationName.trim());
            item.setDosage(it.dosage.trim());
            item.setFrequency(it.frequency.trim());
            item.setDurationDays(it.durationDays);
            item.setInstructions(Checks.optional(it.instructions));
            p.addItem(item);
        }
    }

    /** Validates the request and returns the patient full name (from patient-service). */
    private String validate(PrescriptionRequest req) {
        if (req == null) {
            throw new BadRequestException("Prescription body is required");
        }
        Checks.require(req.patientId, "patientId");
        Checks.required(req.doctorName, "doctorName");
        if (req.issuedAt != null && req.issuedAt.isAfter(LocalDate.now())) {
            throw new BadRequestException("issuedAt cannot be in the future");
        }
        if (req.items == null || req.items.isEmpty()) {
            throw new BadRequestException("At least one prescription item is required");
        }
        for (int i = 0; i < req.items.size(); i++) {
            PrescriptionRequest.Item it = req.items.get(i);
            if (it == null) {
                throw new BadRequestException("items[" + i + "] is empty");
            }
            Checks.required(it.medicationName, "items[" + i + "].medicationName");
            Checks.required(it.dosage, "items[" + i + "].dosage");
            Checks.required(it.frequency, "items[" + i + "].frequency");
            Checks.require(it.durationDays, "items[" + i + "].durationDays");
            if (it.durationDays < 1 || it.durationDays > 365) {
                throw new BadRequestException("items[" + i + "].durationDays must be between 1 and 365");
            }
        }
        JsonNode patient = RestClient.get(PATIENT_SERVICE + "/api/patients/" + req.patientId);
        if (patient == null) {
            throw new NotFoundException("Patient " + req.patientId + " does not exist (patient-service)");
        }
        if (patient.has("active") && !patient.get("active").asBoolean()) {
            throw new BadRequestException("Patient " + req.patientId + " is inactive");
        }
        return (patient.path("firstName").asText("") + " " + patient.path("lastName").asText("")).trim();
    }
}
