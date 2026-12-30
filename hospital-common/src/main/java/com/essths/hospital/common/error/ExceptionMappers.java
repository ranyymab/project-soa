package com.essths.hospital.common.error;

import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;
import jakarta.ws.rs.ext.ExceptionMapper;
import jakarta.ws.rs.ext.Provider;

import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Maps every exception to the common JSON error format.
 */
public class ExceptionMappers {

    private static String pathOf(UriInfo uriInfo) {
        try {
            return uriInfo == null ? "" : uriInfo.getPath();
        } catch (Exception e) {
            return "";
        }
    }

    private static Response build(int status, String error, String message, String path) {
        return Response.status(status)
                .type(MediaType.APPLICATION_JSON)
                .entity(new ApiError(status, error, message, path))
                .build();
    }

    @Provider
    public static class ApiExceptionMapper implements ExceptionMapper<ApiException> {
        @Context
        UriInfo uriInfo;

        @Override
        public Response toResponse(ApiException e) {
            return build(e.getStatus(), e.getError(), e.getMessage(), pathOf(uriInfo));
        }
    }

    @Provider
    public static class WebApplicationExceptionMapper implements ExceptionMapper<WebApplicationException> {
        @Context
        UriInfo uriInfo;

        @Override
        public Response toResponse(WebApplicationException e) {
            Response r = e.getResponse();
            int status = r.getStatus();
            String reason = r.getStatusInfo() == null ? "Error" : r.getStatusInfo().getReasonPhrase();
            String message = e.getMessage() == null ? reason : e.getMessage();
            return build(status, reason, message, pathOf(uriInfo));
        }
    }

    @Provider
    public static class GenericExceptionMapper implements ExceptionMapper<Throwable> {
        private static final Logger LOG = Logger.getLogger(GenericExceptionMapper.class.getName());
        @Context
        UriInfo uriInfo;

        @Override
        public Response toResponse(Throwable e) {
            if (e instanceof ApiException ae) {
                return build(ae.getStatus(), ae.getError(), ae.getMessage(), pathOf(uriInfo));
            }
            if (e instanceof WebApplicationException wae) {
                return build(wae.getResponse().getStatus(), wae.getResponse().getStatusInfo().getReasonPhrase(),
                        wae.getMessage(), pathOf(uriInfo));
            }
            LOG.log(Level.SEVERE, "Unhandled error", e);
            return build(500, "Internal Server Error", "Unexpected server error", pathOf(uriInfo));
        }
    }
}
