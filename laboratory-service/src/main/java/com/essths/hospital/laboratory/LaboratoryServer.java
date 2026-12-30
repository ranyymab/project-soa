package com.essths.hospital.laboratory;

import com.essths.hospital.common.jpa.Jpa;
import com.essths.hospital.laboratory.config.DataSeeder;
import com.essths.hospital.laboratory.config.RestRouter;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.glassfish.jersey.servlet.ServletContainer;

import java.io.File;
import java.util.logging.Logger;

/**
 * Starts laboratory-service on port 8084 (embedded Tomcat 10.1 + Jersey).
 */
public class LaboratoryServer {

    private static final Logger LOG = Logger.getLogger(LaboratoryServer.class.getName());

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("LAB_PORT", "8084"));
        Jpa.init("laboratoryPU", "jdbc:mariadb://127.0.0.1:3306/hospital_lab", "root");
        DataSeeder.seed();

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(new File(System.getProperty("java.io.tmpdir"), "hospital-tomcat-laboratory").getAbsolutePath());
        tomcat.setPort(port);
        tomcat.getConnector();
        Context ctx = tomcat.addContext("", new File(System.getProperty("java.io.tmpdir")).getAbsolutePath());
        Tomcat.addServlet(ctx, "jersey", new ServletContainer(new RestRouter()));
        ctx.addServletMappingDecoded("/*", "jersey");
        tomcat.start();
        LOG.info("laboratory-service started: http://127.0.0.1:" + port + "/api/analyses");
        tomcat.getServer().await();
    }
}
