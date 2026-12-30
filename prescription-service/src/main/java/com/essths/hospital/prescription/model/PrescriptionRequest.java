package com.essths.hospital.prescription.model;

import java.time.LocalDate;
import java.util.List;

/**
 * Input body for creating or updating a prescription.
 */
public class PrescriptionRequest {
    public Long patientId;
    public String doctorName;
    public LocalDate issuedAt;
    public String notes;
    public List<Item> items;

    public static class Item {
        public String medicationName;
        public String dosage;
        public String frequency;
        public Integer durationDays;
        public String instructions;
    }
}
