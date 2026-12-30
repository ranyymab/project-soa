package com.essths.hospital.laboratory.config;

import com.essths.hospital.laboratory.model.Analysis;
import com.essths.hospital.laboratory.repository.AnalysisRepository;

import java.time.LocalDateTime;

/**
 * Inserts one fictional validated analysis (history) when the table is empty.
 */
public final class DataSeeder {

    private DataSeeder() {
    }

    public static void seed() {
        AnalysisRepository repo = new AnalysisRepository();
        if (repo.count() > 0) {
            return;
        }
        Analysis a = new Analysis();
        a.setPatientId(1L);
        a.setPatientName("Amine Ben Salah");
        a.setAnalysisCode("CBC");
        a.setAnalysisName("Complete Blood Count");
        a.setRequestedBy("Dr Sami Khelifi");
        a.setLegacyRequestId("LEG-HISTORY-0001");
        a.setLegacyStatus("COMPLETED");
        a.setStatus(Analysis.Status.VALIDATED);
        a.setResultValue("13.8");
        a.setResultUnit("g/dL (haemoglobin)");
        a.setReferenceRange("12.0 - 16.0 g/dL");
        a.setInterpretation("Within reference range");
        a.setValidatedBy("Dr Sami Khelifi");
        a.setCreatedAt(LocalDateTime.now().minusDays(3));
        a.setResultAt(LocalDateTime.now().minusDays(3).plusMinutes(10));
        a.setValidatedAt(LocalDateTime.now().minusDays(3).plusHours(1));
        repo.save(a);
    }
}
