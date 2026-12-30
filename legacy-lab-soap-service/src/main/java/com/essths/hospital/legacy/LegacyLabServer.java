package com.essths.hospital.legacy;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.legacy.service.LegacyLabServiceImpl;
import jakarta.xml.ws.Endpoint;

import java.util.logging.Logger;

/**
 * Starts the simulated legacy laboratory SOAP service.
 * WSDL: http://127.0.0.1:8085/legacy-lab?wsdl
 */
public class LegacyLabServer {

    private static final Logger LOG = Logger.getLogger(LegacyLabServer.class.getName());

    public static void main(String[] args) {
        int port = Integer.parseInt(System.getenv().getOrDefault("LEGACY_SOAP_PORT", "8085"));
        Jpa.init("legacyLabPU", "jdbc:mariadb://127.0.0.1:3306/hospital_legacy", "root");
        String url = "http://127.0.0.1:" + port + "/legacy-lab";
        Endpoint endpoint = Endpoint.publish(url, new LegacyLabServiceImpl());
        LOG.info("Legacy SOAP laboratory service started: " + url + "  WSDL: " + url + "?wsdl");
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            endpoint.stop();
            Jpa.close();
        }));
    }
}
