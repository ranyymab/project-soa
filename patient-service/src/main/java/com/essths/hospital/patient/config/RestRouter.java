package com.essths.hospital.patient.config;

import com.essths.hospital.common.config.CorsFilter;
import com.essths.hospital.common.config.ObjectMapperProvider;
import com.essths.hospital.common.error.ExceptionMappers;
import jakarta.ws.rs.ApplicationPath;
import org.glassfish.jersey.jackson.JacksonFeature;
import org.glassfish.jersey.server.ResourceConfig;

/**
 * JAX-RS application configuration (RestRouter) of patient-service.
 */
@ApplicationPath("/api")
public class RestRouter extends ResourceConfig {
    public RestRouter() {
        packages("com.essths.hospital.patient.resource");
        register(JacksonFeature.class);
        register(new ObjectMapperProvider());
        register(CorsFilter.class);
        register(ExceptionMappers.ApiExceptionMapper.class);
        register(ExceptionMappers.WebApplicationExceptionMapper.class);
        register(ExceptionMappers.GenericExceptionMapper.class);
    }
}
