package com.essths.hospital.legacy.contract;

import jakarta.xml.bind.annotation.XmlAccessType;
import jakarta.xml.bind.annotation.XmlAccessorType;
import jakarta.xml.bind.annotation.XmlType;
import jakarta.xml.ws.WebFault;

/** Typed SOAP faults of the legacy laboratory service. */
public final class Fault {
    private Fault() {
    }

    @XmlAccessorType(XmlAccessType.FIELD)
    @XmlType(name = "FaultDetail")
    public static class FaultDetail {
        public int status;
        public String code;
        public String message;

        public FaultDetail() {
        }

        public FaultDetail(int status, String code, String message) {
            this.status = status;
            this.code = code;
            this.message = message;
        }
    }

    @WebFault(name = "InvalidRequestFault", targetNamespace = LegacyLabService.NS)
    public static class InvalidRequestFault extends Exception {
        private final FaultDetail faultInfo;

        public InvalidRequestFault(FaultDetail faultInfo) {
            super(faultInfo.message);
            this.faultInfo = faultInfo;
        }

        public InvalidRequestFault(String message, FaultDetail faultInfo) {
            super(message);
            this.faultInfo = faultInfo;
        }

        public FaultDetail getFaultInfo() {
            return faultInfo;
        }
    }

    @WebFault(name = "RequestNotFoundFault", targetNamespace = LegacyLabService.NS)
    public static class RequestNotFoundFault extends Exception {
        private final FaultDetail faultInfo;

        public RequestNotFoundFault(FaultDetail faultInfo) {
            super(faultInfo.message);
            this.faultInfo = faultInfo;
        }

        public RequestNotFoundFault(String message, FaultDetail faultInfo) {
            super(message);
            this.faultInfo = faultInfo;
        }

        public FaultDetail getFaultInfo() {
            return faultInfo;
        }
    }

    @WebFault(name = "ResultNotAvailableFault", targetNamespace = LegacyLabService.NS)
    public static class ResultNotAvailableFault extends Exception {
        private final FaultDetail faultInfo;

        public ResultNotAvailableFault(FaultDetail faultInfo) {
            super(faultInfo.message);
            this.faultInfo = faultInfo;
        }

        public ResultNotAvailableFault(String message, FaultDetail faultInfo) {
            super(message);
            this.faultInfo = faultInfo;
        }

        public FaultDetail getFaultInfo() {
            return faultInfo;
        }
    }

    @WebFault(name = "LegacySystemFault", targetNamespace = LegacyLabService.NS)
    public static class LegacySystemFault extends Exception {
        private final FaultDetail faultInfo;

        public LegacySystemFault(FaultDetail faultInfo) {
            super(faultInfo.message);
            this.faultInfo = faultInfo;
        }

        public LegacySystemFault(String message, FaultDetail faultInfo) {
            super(message);
            this.faultInfo = faultInfo;
        }

        public FaultDetail getFaultInfo() {
            return faultInfo;
        }
    }
}
