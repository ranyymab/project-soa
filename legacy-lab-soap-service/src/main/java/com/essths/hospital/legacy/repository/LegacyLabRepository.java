package com.essths.hospital.legacy.repository;

import com.essths.hospital.legacy.model.LegacyLabRequest;

/**
 * Data access for legacy laboratory requests.
 */
public class LegacyLabRepository {

    public LegacyLabRequest findByRequestId(String requestId) {
        return com.essths.hospital.common.jpa.Jpa.read(em -> {
            var q = em.createQuery("select r from LegacyLabRequest r where r.requestId = :rid", LegacyLabRequest.class);
            q.setParameter("rid", requestId);
            var list = q.getResultList();
            return list.isEmpty() ? null : list.get(0);
        });
    }

    /** Generates the next legacy request id and stores the request. */
    public LegacyLabRequest create(LegacyLabRequest request) {
        return com.essths.hospital.common.jpa.Jpa.inTransaction(em -> {
            Long count = em.createQuery("select count(r) from LegacyLabRequest r", Long.class).getSingleResult();
            request.setRequestId("LEG-" + java.time.Year.now().getValue() + "-" + String.format("%04d", count + 1));
            em.persist(request);
            return request;
        });
    }

    public LegacyLabRequest update(LegacyLabRequest request) {
        return com.essths.hospital.common.jpa.Jpa.inTransaction(em -> em.merge(request));
    }
}
