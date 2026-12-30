package com.essths.hospital.prescription.service;

import com.essths.hospital.prescription.model.Prescription;
import com.essths.hospital.prescription.model.PrescriptionRequest;

import java.util.List;

/**
 * Business contract for prescriptions.
 */
public interface PrescriptionService {

    List<Prescription> list(Long patientId, String q);

    Prescription get(Long id);

    Prescription create(PrescriptionRequest request);

    Prescription update(Long id, PrescriptionRequest request);

    void delete(Long id);

    Prescription cancel(Long id);
}
