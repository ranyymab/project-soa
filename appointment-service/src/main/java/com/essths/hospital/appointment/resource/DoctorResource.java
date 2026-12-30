package com.essths.hospital.appointment.resource;

import com.essths.hospital.appointment.model.Doctor;
import com.essths.hospital.appointment.service.AppointmentService;
import com.essths.hospital.appointment.service.AppointmentServiceImpl;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.UriInfo;

import java.net.URI;
import java.util.List;

/**
 * REST endpoints for doctors (used to select a doctor and filter appointments).
 */
@Path("/api/doctors")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class DoctorResource {

    private final AppointmentService service = new AppointmentServiceImpl();

    @GET
    public List<Doctor> list() {
        return service.doctors();
    }

    @POST
    public Response create(Doctor doctor, @Context UriInfo uriInfo) {
        Doctor created = service.createDoctor(doctor);
        URI location = uriInfo.getAbsolutePathBuilder().path(String.valueOf(created.getId())).build();
        return Response.created(location).entity(created).build();
    }
}
