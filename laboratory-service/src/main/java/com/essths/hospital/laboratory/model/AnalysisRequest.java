package com.essths.hospital.laboratory.model;

/**
 * Input body for creating or updating a laboratory analysis.
 */
public class AnalysisRequest {
    public Long patientId;
    public Long prescriptionId;
    public String analysisCode;
    public String requestedBy;
    public String notes;
    /** Used by PUT: optional status transition. */
    public String status;
    public String validatedBy;
}
