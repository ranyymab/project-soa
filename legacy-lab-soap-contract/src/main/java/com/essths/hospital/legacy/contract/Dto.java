package com.essths.hospital.legacy.contract;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlType;

/** SOAP data structures (doc/literal wrapped). */
public final class Dto {
    private Dto() {
    }

    @XmlAccessorType(XmlAccessType.FIELD)
    @XmlType(name = "SubmitAnalysisRequest")
    public static class SubmitAnalysisRequest {
        public String patientRef;
        public String prescriptionRef;
        public String analysisCode;
        public String requestedBy;

        public SubmitAnalysisRequest() {
        }

        public SubmitAnalysisRequest(String patientRef, String prescriptionRef, String analysisCode, String requestedBy) {
            this.patientRef = patientRef;
            this.prescriptionRef = prescriptionRef;
            this.analysisCode = analysisCode;
            this.requestedBy = requestedBy;
        }
    }

    @XmlAccessorType(XmlAccessType.FIELD)
    @XmlType(name = "SubmitAnalysisResponse")
    public static class SubmitAnalysisResponse {
        public String requestId;
        public String status;
        public String message;
        public String receivedAt;

        public SubmitAnalysisResponse() {
        }
    }

    @XmlAccessorType(XmlAccessType.FIELD)
    @XmlType(name = "AnalysisStatusResponse")
    public static class AnalysisStatusResponse {
        public String requestId;
        public String status;
        public String message;

        public AnalysisStatusResponse() {
        }
    }

    @XmlAccessorType(XmlAccessType.FIELD)
    @XmlType(name = "AnalysisResultResponse")
    public static class AnalysisResultResponse {
        public String requestId;
        public String analysisCode;
        public String status;
        public String resultValue;
        public String unit;
        public String referenceRange;
        public String interpretation;
        public String completedAt;

        public AnalysisResultResponse() {
        }
    }
}
