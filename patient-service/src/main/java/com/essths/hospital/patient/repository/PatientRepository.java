package com.essths.hospital.patient.repository;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.patient.model.Patient;
import jakarta.persistence.TypedQuery;

import java.util.List;

/**
 * Database operations for patients (own database: hospital_patient).
 */
public class PatientRepository {

    public List<Patient> findAll(String query, Boolean active) {
        return Jpa.read(em -> {
            StringBuilder jpql = new StringBuilder("select p from Patient p where 1=1");
            if (query != null && !query.isBlank()) {
                jpql.append(" and (lower(p.firstName) like :q or lower(p.lastName) like :q or lower(concat(p.firstName,' ',p.lastName)) like :q"
                        + " or lower(coalesce(p.email,'')) like :q or coalesce(p.phone,'') like :q)");
            }
            if (active != null) {
                jpql.append(" and p.active = :active");
            }
            jpql.append(" order by p.id");
            TypedQuery<Patient> q = em.createQuery(jpql.toString(), Patient.class);
            if (query != null && !query.isBlank()) {
                q.setParameter("q", "%" + query.trim().toLowerCase() + "%");
            }
            if (active != null) {
                q.setParameter("active", active);
            }
            return q.getResultList();
        });
    }

    public Patient findById(Long id) {
        return Jpa.read(em -> em.find(Patient.class, id));
    }

    public Patient save(Patient p) {
        return Jpa.inTransaction(em -> {
            em.persist(p);
            return p;
        });
    }

    public Patient update(Patient p) {
        return Jpa.inTransaction(em -> em.merge(p));
    }

    public long count() {
        return Jpa.read(em -> em.createQuery("select count(p) from Patient p", Long.class).getSingleResult());
    }
}
