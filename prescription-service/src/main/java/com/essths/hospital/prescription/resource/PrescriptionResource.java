package com.essths.hospital.prescription.resource;

import com.essths.hospital.common.client.RestClient;
import com.essths.hospital.common.error.ApiException;
import com.essths.hospital.common.error.BadRequestException;
import com.essths.hospital.common.error.ServiceUnavailableException;
import com.essths.hospital.prescription.model.Prescription;
import com.essths.hospital.prescription.model.PrescriptionRequest;
import com.essths.hospital.prescription.service.PrescriptionService;
import com.essths.hospital.prescription.service.PrescriptionServiceImpl;
import com.fasterxml.jackson.databind.JsonNode;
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

/**
 * REST endpoints for prescriptions.
 * Also forwards laboratory analysis requests to laboratory-service (orchestration).
 */
@Path("/api/prescriptions")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PrescriptionResource {

    private static final String LAB_SERVICE = RestClient.baseUrl("LAB_SERVICE_URL", "http://127.0.0.1:8084");
    private final PrescriptionService service = new PrescriptionServiceImpl();

    @GET
    public List<Prescription> list(@QueryParam("patientId") Long patientId, @QueryParam("q") String q) {
        return service.list(patientId, q);
    }

    @GET
    @Path("/{id}")
    public Prescription get(@PathParam("id") Long id) {
        return service.get(id);
    }

    @POST
    public Response create(PrescriptionRequest req, @Context UriInfo uriInfo) {
        Prescription created = service.create(req);
        URI location = uriInfo.getAbsolutePathBuilder().path(String.valueOf(created.getId())).build();
        return Response.created(location).entity(created).build();
    }

    @PUT
    @Path("/{id}")
    public Prescription update(@PathParam("id") Long id, PrescriptionRequest req) {
        return service.update(id, req);
    }

    @DELETE
    @Path("/{id}")
    public Response delete(@PathParam("id") Long id) {
        service.delete(id);
        return Response.noContent().build();
    }

    @POST
    @Path("/{id}/cancel")
    public Prescription cancel(@PathParam("id") Long id) {
        return service.cancel(id);
    }

    /** Hands the request to the laboratory REST service (which talks to the legacy SOAP service). */
    @POST
    @Path("/{id}/lab-requests")
    public Response requestAnalysis(@PathParam("id") Long id, LabRequestBody body) {
        Prescription p = service.get(id);
        if (p.getStatus() != Prescription.Status.ACTIVE) {
            throw new BadRequestException("Prescription " + id + " is not active");
        }
        if (body == null || body.analysisCode == null || body.analysisCode.isBlank()) {
            throw new BadRequestException("analysisCode is required (CBC, GLUCOSE, CHOLESTEROL)");
        }
        var payload = new java.util.LinkedHashMap<String, Object>();
        payload.put("patientId", p.getPatientId());
        payload.put("prescriptionId", p.getId());
        payload.put("analysisCode", body.analysisCode.trim().toUpperCase());
        payload.put("requestedBy", p.getDoctorName());
        var result = RestClient.post(LAB_SERVICE + "/api/analyses", payload);
        return Response.status(result.status()).entity(result.body()).build();
    }

    public static class LabRequestBody {
        public String analysisCode;
    }
}
