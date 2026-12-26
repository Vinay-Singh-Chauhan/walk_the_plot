package com.walktheplot;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Full context against a real PostgreSQL (Testcontainers): wiring, Flyway and the health endpoints. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class WalkThePlotApplicationTests {

	@Autowired
	private RestTestClient client;

	@Test
	void servesHealthWithTheDatabaseConnected() {
		client.get().uri("/api/v1/health").exchange()
			.expectStatus().isOk()
			.expectBody().json("{\"status\":\"healthy\"}");
	}

	@Test
	void actuatorHealthIsUp() {
		client.get().uri("/actuator/health").exchange()
			.expectStatus().isOk()
			.expectBody().jsonPath("$.status").isEqualTo("UP");
	}

}
