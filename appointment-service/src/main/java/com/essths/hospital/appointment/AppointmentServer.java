package com.essths.hospital.appointment;

import com.essths.hospital.appointment.config.DataSeeder;
import com.essths.hospital.appointment.config.RestRouter;
import com.essths.hospital.common.jpa.Jpa;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;
import org.glassfish.jersey.servlet.ServletContainer;

import java.io.File;
import java.util.logging.Logger;

/**
 * Starts appointment-service on port 8082 (embedded Tomcat 10.1 + Jersey).
 */
public class AppointmentServer {

    private static final Logger LOG = Logger.getLogger(AppointmentServer.class.getName());

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("APPOINTMENT_PORT", "8082"));
        Jpa.init("appointmentPU", "jdbc:mariadb://127.0.0.1:3306/hospital_appointment", "root");
        DataSeeder.seed();

        Tomcat tomcat = new Tomcat();
        tomcat.setBaseDir(new File(System.getProperty("java.io.tmpdir"), "hospital-tomcat-appointment").getAbsolutePath());
        tomcat.setPort(port);
        tomcat.getConnector();
        Context ctx = tomcat.addContext("", new File(System.getProperty("java.io.tmpdir")).getAbsolutePath());
        Tomcat.addServlet(ctx, "jersey", new ServletContainer(new RestRouter()));
        ctx.addServletMappingDecoded("/*", "jersey");
        tomcat.start();
        LOG.info("appointment-service started: http://127.0.0.1:" + port + "/api/appointments");
        tomcat.getServer().await();
    }
}
