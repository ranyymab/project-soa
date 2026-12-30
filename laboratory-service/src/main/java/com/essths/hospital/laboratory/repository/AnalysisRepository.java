package com.essths.hospital.laboratory.repository;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.laboratory.model.Analysis;
import jakarta.persistence.TypedQuery;

import java.util.List;

/**
 * Database operations for laboratory analyses (own database: hospital_lab).
 */
public class AnalysisRepository {

    public List<Analysis> findAll(Analysis.Status status, Long patientId) {
        return Jpa.read(em -> {
            StringBuilder jpql = new StringBuilder("select a from Analysis a where 1=1");
            if (status != null) {
                jpql.append(" and a.status = :status");
            }
            if (patientId != null) {
                jpql.append(" and a.patientId = :patientId");
            }
            jpql.append(" order by a.id desc");
            TypedQuery<Analysis> q = em.createQuery(jpql.toString(), Analysis.class);
            if (status != null) {
                q.setParameter("status", status);
            }
            if (patientId != null) {
                q.setParameter("patientId", patientId);
            }
            return q.getResultList();
        });
    }

    public Analysis findById(Long id) {
        return Jpa.read(em -> em.find(Analysis.class, id));
    }

    public Analysis save(Analysis a) {
        return Jpa.inTransaction(em -> {
            em.persist(a);
            return a;
        });
    }

    public Analysis update(Analysis a) {
        return Jpa.inTransaction(em -> em.merge(a));
    }

    public void delete(Long id) {
        Jpa.inTransaction(em -> {
            Analysis a = em.find(Analysis.class, id);
            if (a != null) {
                em.remove(a);
            }
            return null;
        });
    }

    public long count() {
        return Jpa.read(em -> em.createQuery("select count(a) from Analysis a", Long.class).getSingleResult());
    }
}
