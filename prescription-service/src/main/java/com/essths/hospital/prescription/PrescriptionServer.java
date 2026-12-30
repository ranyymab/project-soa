package com.essths.hospital.prescription;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.prescription.config.DataSeeder;
import com.essths.hospital.prescription.config.RestRouter;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.glassfish.jersey.servlet.ServletContainer;

import java.io.File;
import java.util.logging.Logger;

/**
 * Starts prescription-service on port 8083 (embedded Tomcat 10.1 + Jersey).
 */
public class PrescriptionServer {

    private static final Logger LOG = Logger.getLogger(PrescriptionServer.class.getName());

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("PRESCRIPTION_PORT", "8083"));
        Jpa.init("prescriptionPU", "jdbc:mariadb://127.0.0.1:3306/hospital_prescription", "root");
        DataSeeder.seed();

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(new File(System.getProperty("java.io.tmpdir"), "hospital-tomcat-prescription").getAbsolutePath());
        tomcat.setPort(port);
        tomcat.getConnector();
        Context ctx = tomcat.addContext("", new File(System.getProperty("java.io.tmpdir")).getAbsolutePath());
        Tomcat.addServlet(ctx, "jersey", new ServletContainer(new RestRouter()));
        ctx.addServletMappingDecoded("/*", "jersey");
        tomcat.start();
        LOG.info("prescription-service started: http://127.0.0.1:" + port + "/api/prescriptions");
        tomcat.getServer().await();
    }
}
