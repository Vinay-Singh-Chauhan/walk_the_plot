package com.walktheplot.bootstrap.adapter.in.web;

import com.walktheplot.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * Liveness and readiness probes on the full server against a real PostgreSQL. Neither probe calls
 * Sarvam (no key is set here), and every response carries a request ID.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "wtp.sarvam.api-key=")
@AutoConfigureRestTestClient
class HealthProbesTests {

	@Autowired
	private RestTestClient client;

	@Test
	void livenessIsUpWithoutSarvam() {
		client.get().uri("/actuator/health/liveness").exchange()
			.expectStatus().isOk()
			.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

	@Test
	void readinessIsUpWhenTheDatabaseAnswers() {
		client.get().uri("/actuator/health/readiness").exchange()
			.expectStatus().isOk()
			.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

	@Test
	void everyResponseCarriesARequestId() {
		client.get().uri("/api/v1/health").exchange()
			.expectStatus().isOk()
			.expectHeader().valueMatches(RequestIdFilter.HEADER, "req_[0-9a-f]{16}");
	}

}
