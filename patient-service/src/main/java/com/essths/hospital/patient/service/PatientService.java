package com.essths.hospital.patient.service;

import com.essths.hospital.patient.model.Patient;

import java.util.List;

/**
 * Business contract for patient management.
 */
public interface PatientService {

    List<Patient> list(String query, Boolean active);

    Patient get(Long id);

    Patient create(Patient patient);

    Patient update(Long id, Patient patient);

    void deactivate(Long id);

    Patient reactivate(Long id);
}
