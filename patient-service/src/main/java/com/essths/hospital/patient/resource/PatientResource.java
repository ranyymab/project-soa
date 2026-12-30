package com.essths.hospital.patient.resource;

import com.essths.hospital.patient.model.Patient;
import com.essths.hospital.patient.service.PatientService;
import com.essths.hospital.patient.service.PatientServiceImpl;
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
 * REST endpoints for patients.
 * GET    /api/patients?q=&active=
 * GET    /api/patients/{id}
 * POST   /api/patients
 * PUT    /api/patients/{id}
 * DELETE /api/patients/{id}          (deactivation - soft delete)
 * POST   /api/patients/{id}/reactivate
 */
@Path("/api/patients")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class PatientResource {

    private final PatientService service = new PatientServiceImpl();

    @GET
    public List<Patient> list(@QueryParam("q") String q, @QueryParam("active") Boolean active) {
        return service.list(q, active);
    }

    @GET
    @Path("/{id}")
    public Patient get(@PathParam("id") Long id) {
        return service.get(id);
    }

    @POST
    public Response create(Patient patient, @Context UriInfo uriInfo) {
        Patient created = service.create(patient);
        URI location = uriInfo.getAbsolutePathBuilder().path(String.valueOf(created.getId())).build();
        return Response.created(location).entity(created).build();
    }

    @PUT
    @Path("/{id}")
    public Patient update(@PathParam("id") Long id, Patient patient) {
        return service.update(id, patient);
    }

    @DELETE
    @Path("/{id}")
    public Response deactivate(@PathParam("id") Long id) {
        service.deactivate(id);
        return Response.noContent().build();
    }

    @POST
    @Path("/{id}/reactivate")
    public Patient reactivate(@PathParam("id") Long id) {
        return service.reactivate(id);
    }
}
