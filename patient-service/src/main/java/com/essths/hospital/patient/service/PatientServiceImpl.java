package com.essths.hospital.patient.service;

import com.essths.hospital.common.error.BadRequestException;
import com.essths.hospital.common.error.NotFoundException;
import com.essths.hospital.common.util.Checks;
import com.essths.hospital.patient.model.Patient;
import com.essths.hospital.patient.repository.PatientRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;
import java.util.regex.Pattern;

public class PatientServiceImpl implements PatientService {

    private static final Set<String> GENDERS = Set.of("MALE", "FEMALE", "OTHER");
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final PatientRepository repository = new PatientRepository();

    @Override
    public List<Patient> list(String query, Boolean active) {
        return repository.findAll(query, active);
    }

    @Override
    public Patient get(Long id) {
        Patient p = repository.findById(id);
        if (p == null) {
            throw new NotFoundException("Patient " + id + " not found");
        }
        return p;
    }

    @Override
    public Patient create(Patient input) {
        validate(input);
        Patient p = new Patient();
        copy(input, p);
        p.setActive(true);
        p.setCreatedAt(LocalDateTime.now());
        return repository.save(p);
    }

    @Override
    public Patient update(Long id, Patient input) {
        Patient existing = get(id);
        validate(input);
        copy(input, existing);
        return repository.update(existing);
    }

    @Override
    public void deactivate(Long id) {
        Patient existing = get(id);
        if (!existing.isActive()) {
            throw new BadRequestException("Patient " + id + " is already inactive");
        }
        existing.setActive(false);
        repository.update(existing);
    }

    @Override
    public Patient reactivate(Long id) {
        Patient existing = get(id);
        existing.setActive(true);
        return repository.update(existing);
    }

    private void validate(Patient p) {
        if (p == null) {
            throw new BadRequestException("Patient body is required");
        }
        p.setFirstName(Checks.required(p.getFirstName(), "firstName"));
        p.setLastName(Checks.required(p.getLastName(), "lastName"));
        Checks.require(p.getDateOfBirth(), "dateOfBirth");
        if (p.getDateOfBirth().isAfter(LocalDate.now())) {
            throw new BadRequestException("dateOfBirth cannot be in the future");
        }
        String gender = Checks.required(p.getGender(), "gender").toUpperCase();
        if (!GENDERS.contains(gender)) {
            throw new BadRequestException("gender must be MALE, FEMALE or OTHER");
        }
        p.setGender(gender);
        p.setPhone(Checks.optional(p.getPhone()));
        p.setEmail(Checks.optional(p.getEmail()));
        if (p.getEmail() != null && !p.getEmail().isBlank() && !EMAIL.matcher(p.getEmail()).matches()) {
            throw new BadRequestException("email format is invalid");
        }
        p.setAddress(Checks.optional(p.getAddress()));
    }

    private void copy(Patient from, Patient to) {
        to.setFirstName(from.getFirstName());
        to.setLastName(from.getLastName());
        to.setDateOfBirth(from.getDateOfBirth());
        to.setGender(from.getGender());
        to.setPhone(from.getPhone());
        to.setEmail(from.getEmail());
        to.setAddress(from.getAddress());
    }
}
