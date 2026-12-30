package com.essths.hospital.common.client;

import com.essths.hospital.common.config.Json;
import com.essths.hospital.common.error.ServiceUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

/**
 * Tiny HTTP client used for service-to-service REST calls.
 */
public final class RestClient {

    private static final HttpClient CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(3))
            .build();

    private RestClient() {
    }

    /** Result of a POST call. */
    public record PostResult(int status, JsonNode body, String rawBody) {
    }

    public static String baseUrl(String envName, String defaultUrl) {
        String v = System.getenv(envName);
        return (v == null || v.isBlank()) ? defaultUrl : v.replaceAll("/$", "");
    }

    /**
     * GET a JSON resource. Returns null on 404. Throws 502 when the remote service is down.
     */
    public static JsonNode get(String url) {
        try {
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(4))
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> res = CLIENT.send(req, HttpResponse.BodyHandlers.ofString());
            if (res.statusCode() == 404) {
                return null;
            }
            if (res.statusCode() >= 200 && res.statusCode() < 300) {
                return res.body() == null || res.body().isBlank() ? Json.mapper().nullNode() : Json.mapper().readTree(res.body());
            }
            throw new ServiceUnavailableException("Remote service error (HTTP " + res.statusCode() + ") for " + url);
        } catch (ServiceUnavailableException e) {
            throw e;
        } catch (Exception e) {
            throw new ServiceUnavailableException("Service unavailable: " + url + " (" + e.getClass().getSimpleName() + ")");
        }
    }

    /**
     * POST a JSON body. Returns the remote status and JSON body. Throws 502 when the remote service is down.
     */
    public static PostResult post(String url, Object body) {
        try {
            String json = body instanceof String s ? s : Json.mapper().writeValueAsString(body);
            HttpRequest req = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(8))
                    .header("Accept", "application/json")
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> res = CLIENT.send(req, HttpResponse.BodyHandlers.ofString());
            JsonNode node;
            try {
                node = res.body() == null || res.body().isBlank() ? Json.mapper().nullNode() : Json.mapper().readTree(res.body());
            } catch (Exception parse) {
                node = Json.mapper().nullNode();
            }
            return new PostResult(res.statusCode(), node, res.body());
        } catch (Exception e) {
            throw new ServiceUnavailableException("Service unavailable: " + url + " (" + e.getClass().getSimpleName() + ")");
        }
    }
}
