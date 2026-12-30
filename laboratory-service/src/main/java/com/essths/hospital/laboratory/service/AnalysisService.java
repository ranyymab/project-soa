package com.essths.hospital.laboratory.service;

import com.essths.hospital.laboratory.model.Analysis;
import com.essths.hospital.laboratory.model.AnalysisRequest;

import java.util.List;
import java.util.Map;

/**
 * Business contract for laboratory analyses.
 */
public interface AnalysisService {

    List<Analysis> list(String status, Long patientId);

    Analysis get(Long id);

    Analysis create(AnalysisRequest request);

    Analysis update(Long id, AnalysisRequest request);

    void delete(Long id);

    Analysis start(Long id);

    Analysis fetchResult(Long id);

    Analysis validate(Long id, String validatedBy);

    Analysis cancel(Long id);

    List<Map<String, String>> catalog();
}
