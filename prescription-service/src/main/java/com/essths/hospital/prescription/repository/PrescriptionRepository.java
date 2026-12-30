package com.essths.hospital.prescription.repository;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.prescription.model.Prescription;
import jakarta.persistence.TypedQuery;

import java.util.List;

/**
 * Database operations for prescriptions (own database: hospital_prescription).
 */
public class PrescriptionRepository {

    public List<Prescription> findAll(Long patientId, String q) {
        return Jpa.read(em -> {
            StringBuilder jpql = new StringBuilder("select distinct p from Prescription p left join fetch p.items where 1=1");
            if (patientId != null) {
                jpql.append(" and p.patientId = :patientId");
            }
            if (q != null && !q.isBlank()) {
                jpql.append(" and (lower(p.doctorName) like :q or lower(p.patientName) like :q)");
            }
            jpql.append(" order by p.id desc");
            TypedQuery<Prescription> query = em.createQuery(jpql.toString(), Prescription.class);
            if (patientId != null) {
                query.setParameter("patientId", patientId);
            }
            if (q != null && !q.isBlank()) {
                query.setParameter("q", "%" + q.trim().toLowerCase() + "%");
            }
            return query.getResultList();
        });
    }

    public Prescription findById(Long id) {
        return Jpa.read(em -> {
            List<Prescription> list = em.createQuery(
                    "select distinct p from Prescription p left join fetch p.items where p.id = :id", Prescription.class)
                    .setParameter("id", id)
                    .getResultList();
            return list.isEmpty() ? null : list.get(0);
        });
    }

    public Prescription save(Prescription p) {
        return Jpa.inTransaction(em -> {
            em.persist(p);
            return p;
        });
    }

    public Prescription update(Prescription p) {
        return Jpa.inTransaction(em -> {
            Prescription merged = em.merge(p);
            merged.getItems().size();
            return merged;
        });
    }

    public void delete(Long id) {
        Jpa.inTransaction(em -> {
            Prescription p = em.find(Prescription.class, id);
            if (p != null) {
                em.remove(p);
            }
            return null;
        });
    }

    public long count() {
        return Jpa.read(em -> em.createQuery("select count(p) from Prescription p", Long.class).getSingleResult());
    }
}
