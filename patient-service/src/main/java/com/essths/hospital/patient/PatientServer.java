package com.essths.hospital.patient;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.patient.config.DataSeeder;
import com.essths.hospital.patient.config.RestRouter;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.glassfish.jersey.servlet.ServletContainer;

import java.io.File;
import java.util.logging.Logger;

/**
 * Starts patient-service on port 8081 (embedded Tomcat 10.1 + Jersey).
 * Can be run from Eclipse with "Run As > Java Application".
 */
public class PatientServer {

    private static final Logger LOG = Logger.getLogger(PatientServer.class.getName());

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("PATIENT_PORT", "8081"));
        Jpa.init("patientPU", "jdbc:mariadb://127.0.0.1:3306/hospital_patient", "root");
        DataSeeder.seed();

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(new File(System.getProperty("java.io.tmpdir"), "hospital-tomcat-patient").getAbsolutePath());
        tomcat.setPort(port);
        tomcat.getConnector();
        Context ctx = tomcat.addContext("", new File(System.getProperty("java.io.tmpdir")).getAbsolutePath());
        Tomcat.addServlet(ctx, "jersey", new ServletContainer(new RestRouter()));
        ctx.addServletMappingDecoded("/*", "jersey");
        tomcat.start();
        LOG.info("patient-service started: http://127.0.0.1:" + port + "/api/patients");
        tomcat.getServer().await();
    }
}
