package com.essths.hospital.common.jpa;

import jakarta.persistence.EntityManager;
import jakarta.persistence.EntityManagerFactory;
import jakarta.persistence.EntityTransaction;
import jakarta.persistence.Persistence;

import java.util.HashMap;
import java.util.Map;
import java.util.function.Function;

/**
 * Small JPA helper. One EntityManagerFactory per service (one persistence unit).
 * Database settings come from environment variables with local demo defaults:
 * DB_URL, DB_USER, DB_PASSWORD.
 */
public final class Jpa {

    private static EntityManagerFactory emf;

    private Jpa() {
    }

    public static synchronized void init(String persistenceUnit, String defaultUrl, String defaultUser) {
        if (emf != null) {
            return;
        }
        Map<String, Object> props = new HashMap<>();
        props.put("jakarta.persistence.jdbc.url", env("DB_URL", defaultUrl));
        props.put("jakarta.persistence.jdbc.user", env("DB_USER", defaultUser));
        props.put("jakarta.persistence.jdbc.password", env("DB_PASSWORD", ""));
        props.put("hibernate.hbm2ddl.auto", env("HIBERNATE_DDL", "update"));
        props.put("hibernate.show_sql", "false");
        emf = Persistence.createEntityManagerFactory(persistenceUnit, props);
    }

    private static String env(String key, String def) {
        String v = System.getenv(key);
        return (v == null || v.isBlank()) ? def : v;
    }

    public static EntityManager em() {
        return emf.createEntityManager();
    }

    /** Runs work inside one transaction. */
    public static <T> T inTransaction(Function<EntityManager, T> work) {
        EntityManager em = em();
        EntityTransaction tx = em.getTransaction();
        try {
            tx.begin();
            T result = work.apply(em);
            tx.commit();
            return result;
        } catch (RuntimeException e) {
            if (tx.isActive()) {
                tx.rollback();
            }
            throw e;
        } finally {
            em.close();
        }
    }

    /** Runs read-only work. */
    public static <T> T read(Function<EntityManager, T> work) {
        EntityManager em = em();
        try {
            return work.apply(em);
        } finally {
            em.close();
        }
    }

    public static synchronized void close() {
        if (emf != null) {
            emf.close();
            emf = null;
        }
    }
}
