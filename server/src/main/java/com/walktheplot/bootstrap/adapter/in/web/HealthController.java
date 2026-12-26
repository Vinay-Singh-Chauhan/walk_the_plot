package com.walktheplot.bootstrap.adapter.in.web;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Liveness check for Compose, the host and the app. It never calls Sarvam or the database, so an
 * outside failure cannot make the server look dead and trigger a restart.
 */
@RestController
@RequestMapping(path = "/api/v1/health", produces = MediaType.APPLICATION_JSON_VALUE)
public class HealthController {

	public record HealthResponse(String status) {
	}

	private static final HealthResponse HEALTHY = new HealthResponse("healthy");

	@GetMapping
	public HealthResponse health() {
		return HEALTHY;
	}

}
