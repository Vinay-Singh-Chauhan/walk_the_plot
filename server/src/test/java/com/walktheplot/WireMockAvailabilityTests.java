package com.walktheplot;

import static com.github.tomakehurst.wiremock.client.WireMock.get;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

/** Proves WireMock runs on this classpath, so Sarvam adapters can be tested against stubs. */
class WireMockAvailabilityTests {

	private final WireMockServer wireMock = new WireMockServer(options().dynamicPort());

	@BeforeEach
	void start() {
		wireMock.start();
	}

	@AfterEach
	void stop() {
		wireMock.stop();
	}

	@Test
	void servesAStubbedResponse() {
		wireMock.stubFor(get("/ping").willReturn(okJson("{\"ok\":true}")));

		String body = RestClient.create(wireMock.baseUrl()).get().uri("/ping").retrieve().body(String.class);

		assertThat(body).isEqualTo("{\"ok\":true}");
	}

}
