package com.walktheplot.bootstrap.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Web slice only: the health endpoint needs no database and no Sarvam. */
@WebMvcTest(HealthController.class)
class HealthControllerTests {

	@Autowired
	private MockMvcTester mvc;

	@Test
	void reportsHealthyWithoutAnyOutsideDependency() {
		assertThat(mvc.get().uri("/api/v1/health"))
			.hasStatus(HttpStatus.OK)
			.hasContentTypeCompatibleWith(MediaType.APPLICATION_JSON)
			.bodyJson()
			.isStrictlyEqualTo("{\"status\":\"healthy\"}");
	}

}
