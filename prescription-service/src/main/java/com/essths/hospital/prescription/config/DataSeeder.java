package com.essths.hospital.prescription.config;

import com.essths.hospital.prescription.model.Prescription;
import com.essths.hospital.prescription.model.PrescriptionItem;
import com.essths.hospital.prescription.repository.PrescriptionRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Inserts one fictional demonstration prescription when the table is empty.
 */
public final class DataSeeder {

    private DataSeeder() {
    }

    public static void seed() {
        PrescriptionRepository repo = new PrescriptionRepository();
        if (repo.count() > 0) {
            return;
        }
        Prescription p = new Prescription();
        p.setPatientId(2L);
        p.setPatientName("Sonia Trabelsi");
        p.setDoctorName("Dr Ines Bouazizi");
        p.setIssuedAt(LocalDate.now());
        p.setNotes("Fictional demonstration prescription");
        p.setStatus(Prescription.Status.ACTIVE);
        p.setCreatedAt(LocalDateTime.now());

        PrescriptionItem i1 = new PrescriptionItem();
        i1.setMedicationName("Paracetamol 500 mg");
        i1.setDosage("1 tablet");
        i1.setFrequency("3 times per day");
        i1.setDurationDays(5);
        i1.setInstructions("After meals");
        p.addItem(i1);

        PrescriptionItem i2 = new PrescriptionItem();
        i2.setMedicationName("Bisoprolol 2.5 mg");
        i2.setDosage("1 tablet");
        i2.setFrequency("Once per day in the morning");
        i2.setDurationDays(30);
        i2.setInstructions("Do not stop without medical advice");
        p.addItem(i2);

        repo.save(p);
    }
}
