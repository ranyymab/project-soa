package com.essths.hospital.patient.config;

import com.essths.hospital.patient.model.Patient;
import com.essths.hospital.patient.repository.PatientRepository;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Inserts fictional demonstration patients when the table is empty.
 */
public final class DataSeeder {

    private DataSeeder() {
    }

    public static void seed() {
        PatientRepository repo = new PatientRepository();
        if (repo.count() > 0) {
            return;
        }
        String[][] rows = {
                {"Amine", "Ben Salah", "1985-04-12", "MALE", "+216 20 111 001", "amine.bensalah@example.tn", "12 Rue de la Liberte, Sousse"},
                {"Sonia", "Trabelsi", "1992-09-03", "FEMALE", "+216 20 111 002", "sonia.trabelsi@example.tn", "5 Avenue Habib Bourguiba, Tunis"},
                {"Karim", "Mansour", "1978-01-27", "MALE", "+216 20 111 003", "karim.mansour@example.tn", "8 Rue du Canal, Sfax"},
                {"Leila", "Gharbi", "2001-06-18", "FEMALE", "+216 20 111 004", "leila.gharbi@example.tn", "22 Rue Ibn Khaldoun, Hammam Sousse"},
                {"Youssef", "Jaziri", "1965-11-09", "MALE", "+216 20 111 005", "youssef.jaziri@example.tn", "3 Rue de Carthage, Monastir"},
                {"Nour", "Ayari", "1998-02-25", "FEMALE", "+216 20 111 006", "nour.ayari@example.tn", "17 Rue de la Medina, Sousse"}
        };
        for (String[] r : rows) {
            Patient p = new Patient();
            p.setFirstName(r[0]);
            p.setLastName(r[1]);
            p.setDateOfBirth(LocalDate.parse(r[2]));
            p.setGender(r[3]);
            p.setPhone(r[4]);
            p.setEmail(r[5]);
            p.setAddress(r[6]);
            p.setActive(true);
            p.setCreatedAt(LocalDateTime.now());
            repo.save(p);
        }
    }
}
