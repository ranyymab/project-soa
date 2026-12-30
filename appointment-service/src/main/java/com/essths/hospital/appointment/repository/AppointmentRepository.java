package com.essths.hospital.appointment.repository;

import com.essths.hospital.appointment.model.Appointment;
import com.essths.hospital.appointment.model.Doctor;
import com.essths.hospital.common.jpa.Jpa;
import jakarta.persistence.TypedQuery;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Database operations for appointments and doctors (own database: hospital_appointment).
 */
public class AppointmentRepository {

    public List<Appointment> findAll(Long doctorId, Long patientId, Appointment.Status status, LocalDate date) {
        return Jpa.read(em -> {
            StringBuilder jpql = new StringBuilder("select a from Appointment a where 1=1");
            if (doctorId != null) {
                jpql.append(" and a.doctorId = :doctorId");
            }
            if (patientId != null) {
                jpql.append(" and a.patientId = :patientId");
            }
            if (status != null) {
                jpql.append(" and a.status = :status");
            }
            if (date != null) {
                jpql.append(" and a.dateTime >= :from and a.dateTime < :to");
            }
            jpql.append(" order by a.dateTime");
            TypedQuery<Appointment> q = em.createQuery(jpql.toString(), Appointment.class);
            if (doctorId != null) {
                q.setParameter("doctorId", doctorId);
            }
            if (patientId != null) {
                q.setParameter("patientId", patientId);
            }
            if (status != null) {
                q.setParameter("status", status);
            }
            if (date != null) {
                q.setParameter("from", date.atStartOfDay());
                q.setParameter("to", date.plusDays(1).atStartOfDay());
            }
            return q.getResultList();
        });
    }

    public Appointment findById(Long id) {
        return Jpa.read(em -> em.find(Appointment.class, id));
    }

    /**
     * Active (non-cancelled) appointments of one doctor that overlap [start, end).
     */
    public List<Appointment> findConflicts(Long doctorId, LocalDateTime start, LocalDateTime end, Long excludeId) {
        List<Appointment> candidates = Jpa.read(em -> {
            String jpql = "select a from Appointment a where a.doctorId = :doctorId"
                    + " and a.status in :statuses"
                    + " and a.dateTime >= :windowStart and a.dateTime < :end";
            if (excludeId != null) {
                jpql += " and a.id <> :excludeId";
            }
            TypedQuery<Appointment> q = em.createQuery(jpql, Appointment.class);
            q.setParameter("doctorId", doctorId);
            q.setParameter("statuses", List.of(Appointment.Status.SCHEDULED, Appointment.Status.CONFIRMED));
            q.setParameter("windowStart", start.minusHours(8));
            q.setParameter("end", end);
            if (excludeId != null) {
                q.setParameter("excludeId", excludeId);
            }
            return q.getResultList();
        });
        return candidates.stream()
                .filter(a -> a.getDateTime().isBefore(end) && a.getDateTime().plusMinutes(a.getDurationMinutes()).isAfter(start))
                .toList();
    }

    public Appointment save(Appointment a) {
        return Jpa.inTransaction(em -> {
            em.persist(a);
            return a;
        });
    }

    public Appointment update(Appointment a) {
        return Jpa.inTransaction(em -> em.merge(a));
    }

    public List<Doctor> findDoctors(boolean onlyActive) {
        return Jpa.read(em -> {
            String jpql = onlyActive ? "select d from Doctor d where d.active = true order by d.id" : "select d from Doctor d order by d.id";
            return em.createQuery(jpql, Doctor.class).getResultList();
        });
    }

    public Doctor findDoctor(Long id) {
        return Jpa.read(em -> em.find(Doctor.class, id));
    }

    public Doctor saveDoctor(Doctor d) {
        return Jpa.inTransaction(em -> {
            em.persist(d);
            return d;
        });
    }

    public long countDoctors() {
        return Jpa.read(em -> em.createQuery("select count(d) from Doctor d", Long.class).getSingleResult());
    }

    public long countAppointments() {
        return Jpa.read(em -> em.createQuery("select count(a) from Appointment a", Long.class).getSingleResult());
    }
}
