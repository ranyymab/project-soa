package com.essths.hospital.appointment.resource;

import com.essths.hospital.appointment.model.Appointment;
import com.essths.hospital.appointment.model.AppointmentRequest;
import com.essths.hospital.appointment.service.AppointmentService;
import com.essths.hospital.appointment.service.AppointmentServiceImpl;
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
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

/**
 * REST endpoints for appointments.
 */
@Path("/api/appointments")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AppointmentResource {

    private final AppointmentService service = new AppointmentServiceImpl();

    @GET
    public List<Appointment> list(@QueryParam("doctorId") Long doctorId,
                                  @QueryParam("patientId") Long patientId,
                                  @QueryParam("status") String status,
                                  @QueryParam("date") String date) {
        Appointment.Status st = parseStatus(status);
        LocalDate d = parseDate(date);
        return service.list(doctorId, patientId, st, d);
    }

    @GET
    @Path("/{id}")
    public Appointment get(@PathParam("id") Long id) {
        return service.get(id);
    }

    @POST
    public Response create(AppointmentRequest req, @Context UriInfo uriInfo) {
        Appointment created = service.create(req);
        URI location = uriInfo.getAbsolutePathBuilder().path(String.valueOf(created.getId())).build();
        return Response.created(location).entity(created).build();
    }

    @PUT
    @Path("/{id}")
    public Appointment update(@PathParam("id") Long id, AppointmentRequest req) {
        return service.update(id, req);
    }

    /** Delete = cancel the appointment (history is kept). */
    @DELETE
    @Path("/{id}")
    public Response delete(@PathParam("id") Long id) {
        service.cancel(id);
        return Response.noContent().build();
    }

    @POST
    @Path("/{id}/confirm")
    public Appointment confirm(@PathParam("id") Long id) {
        return service.changeStatus(id, Appointment.Status.CONFIRMED);
    }

    @POST
    @Path("/{id}/complete")
    public Appointment complete(@PathParam("id") Long id) {
        return service.changeStatus(id, Appointment.Status.COMPLETED);
    }

    @POST
    @Path("/{id}/cancel")
    public Appointment cancel(@PathParam("id") Long id) {
        return service.cancel(id);
    }

    @GET
    @Path("/availability")
    public Map<String, Object> availability(@QueryParam("doctorId") Long doctorId,
                                            @QueryParam("dateTime") String dateTime,
                                            @QueryParam("durationMinutes") Integer durationMinutes,
                                            @QueryParam("excludeId") Long excludeId) {
        LocalDateTime dt;
        try {
            dt = LocalDateTime.parse(dateTime == null ? "" : dateTime);
        } catch (DateTimeParseException e) {
            throw new com.essths.hospital.common.error.BadRequestException("dateTime must use ISO format yyyy-MM-ddTHH:mm");
        }
        return service.availability(doctorId, dt, durationMinutes, excludeId);
    }

    private static Appointment.Status parseStatus(String status) {
        if (status == null || status.isBlank()) {
            return null;
        }
        try {
            return Appointment.Status.valueOf(status.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new com.essths.hospital.common.error.BadRequestException("status must be SCHEDULED, CONFIRMED, COMPLETED or CANCELLED");
        }
    }

    private static LocalDate parseDate(String date) {
        if (date == null || date.isBlank()) {
            return null;
        }
        try {
            return LocalDate.parse(date.trim());
        } catch (DateTimeParseException e) {
            throw new com.essths.hospital.common.error.BadRequestException("date must use ISO format yyyy-MM-dd");
        }
    }
}
