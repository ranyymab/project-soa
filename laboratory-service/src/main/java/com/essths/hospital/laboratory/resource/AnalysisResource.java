package com.essths.hospital.laboratory.resource;

import com.essths.hospital.laboratory.model.Analysis;
import com.essths.hospital.laboratory.model.AnalysisRequest;
import com.essths.hospital.laboratory.service.AnalysisService;
import com.essths.hospital.laboratory.service.AnalysisServiceImpl;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.DELETE;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.PUT;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.PathParam;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;

import java.net.URI;
import java.util.List;
import java.util.Map;

/**
 * REST endpoints for laboratory analyses.
 * POST /api/analyses                -> creates the analysis and calls the legacy SOAP service
 * POST /api/analyses/{id}/start     -> IN_PROGRESS (checks SOAP status)
 * POST /api/analyses/{id}/fetch-result -> COMPLETED (SOAP getAnalysisResult)
 * POST /api/analyses/{id}/validate  -> VALIDATED (doctor)
 * POST /api/analyses/{id}/cancel    -> CANCELLED
 */
@Path("/api/analyses")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AnalysisResource {

    private final AnalysisService service = new AnalysisServiceImpl();

    @GET
    public List<Analysis> list(@QueryParam("status") String status, @QueryParam("patientId") Long patientId) {
        return service.list(status, patientId);
    }

    @GET
    @Path("/catalog")
    public List<Map<String, String>> catalog() {
        return service.catalog();
    }

    @GET
    @Path("/{id}")
    public Analysis get(@PathParam("id") Long id) {
        return service.get(id);
    }

    @POST
    public Response create(AnalysisRequest req, @Context UriInfo uriInfo) {
        Analysis created = service.create(req);
        URI location = uriInfo.getAbsolutePathBuilder().path(String.valueOf(created.getId())).build();
        return Response.created(location).entity(created).build();
    }

    @PUT
    @Path("/{id}")
    public Analysis update(@PathParam("id") Long id, AnalysisRequest req) {
        return service.update(id, req);
    }

    @DELETE
    @Path("/{id}")
    public Response delete(@PathParam("id") Long id) {
        service.delete(id);
        return Response.noContent().build();
    }

    @POST
    @Path("/{id}/start")
    public Analysis start(@PathParam("id") Long id) {
        return service.start(id);
    }

    @POST
    @Path("/{id}/fetch-result")
    public Analysis fetchResult(@PathParam("id") Long id) {
        return service.fetchResult(id);
    }

    /** Body is optional: {"validatedBy": "Dr Ines Bouazizi"}. */
    @POST
    @Path("/{id}/validate")
    public Analysis validate(@PathParam("id") Long id, ValidateBody body) {
        return service.validate(id, body == null ? null : body.validatedBy);
    }

    @POST
    @Path("/{id}/cancel")
    public Analysis cancel(@PathParam("id") Long id) {
        return service.cancel(id);
    }

    public static class ValidateBody {
        public String validatedBy;
    }
}
