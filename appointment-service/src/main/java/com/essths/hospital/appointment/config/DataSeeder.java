package com.essths.hospital.appointment.config;

import com.essths.hospital.appointment.model.Appointment;
import com.essths.hospital.appointment.model.Doctor;
import com.essths.hospital.appointment.repository.AppointmentRepository;

import java.time.LocalDateTime;

/**
 * Inserts fictional demonstration doctors and appointments when the tables are empty.
 */
public final class DataSeeder {

    private DataSeeder() {
    }

    public static void seed() {
        AppointmentRepository repo = new AppointmentRepository();
        if (repo.countDoctors() == 0) {
            String[][] doctors = {
                    {"Sami", "Khelifi", "General Medicine"},
                    {"Ines", "Bouazizi", "Cardiology"},
                    {"Mehdi", "Chaabane", "Endocrinology"},
                    {"Rania", "Zouari", "Haematology"}
            };
            for (String[] d : doctors) {
                Doctor doc = new Doctor();
                doc.setFirstName(d[0]);
                doc.setLastName(d[1]);
                doc.setSpecialty(d[2]);
                doc.setActive(true);
                repo.saveDoctor(doc);
            }
        }
        if (repo.countAppointments() > 0) {
            return;
        }
        // Demo appointments in the next days (fictional data).
        seedAppointment(repo, 1, "Amine Ben Salah", 1, "Dr Sami Khelifi", "General Medicine",
                LocalDateTime.now().plusDays(1).withHour(9).withMinute(0).withSecond(0).withNano(0), "Annual check-up", Appointment.Status.SCHEDULED);
        seedAppointment(repo, 2, "Sonia Trabelsi", 2, "Dr Ines Bouazizi", "Cardiology",
                LocalDateTime.now().plusDays(1).withHour(11).withMinute(0).withSecond(0).withNano(0), "Palpitations", Appointment.Status.CONFIRMED);
        seedAppointment(repo, 3, "Karim Mansour", 3, "Dr Mehdi Chaabane", "Endocrinology",
                LocalDateTime.now().plusDays(2).withHour(14).withMinute(30).withSecond(0).withNano(0), "Diabetes follow-up", Appointment.Status.SCHEDULED);
    }

    private static void seedAppointment(AppointmentRepository repo, long patientId, String patientName,
                                        long doctorId, String doctorName, String specialty,
                                        LocalDateTime dt, String reason, Appointment.Status status) {
        Appointment a = new Appointment();
        a.setPatientId(patientId);
        a.setPatientName(patientName);
        a.setDoctorId(doctorId);
        a.setDoctorName(doctorName);
        a.setSpecialty(specialty);
        a.setDateTime(dt);
        a.setDurationMinutes(30);
        a.setReason(reason);
        a.setStatus(status);
        a.setCreatedAt(LocalDateTime.now());
        repo.save(a);
    }
}
