package com.walktheplot.bootstrap.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.bootstrap.adapter.config.CorsFilterConfiguration;
import com.walktheplot.bootstrap.adapter.config.CorsProperties;
import com.walktheplot.bootstrap.adapter.config.RateLimitConfiguration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Exactly PUBLIC_ORIGIN(s), VERCEL_ORIGIN and https://localhost may call the API from a browser. */
@WebMvcTest(HealthController.class)
@Import({ CorsFilterConfiguration.class, RateLimitConfiguration.class })
@TestPropertySource(properties = { "wtp.cors.public-origins=https://walk.example.org,https://www.walk.example.org",
		"wtp.cors.vercel-origins=https://walk-the-plot.vercel.app" })
class CorsFilterTests {

	@Autowired
	private MockMvcTester mvc;

	private MvcTestResult preflight(String origin, String method, String headers) {
		return mvc.options().uri("/api/v1/walks/abc/answers")
			.header("Origin", origin)
			.header("Access-Control-Request-Method", method)
			.header("Access-Control-Request-Headers", headers)
			.exchange();
	}

	@ParameterizedTest
	@ValueSource(strings = { "https://walk.example.org", "https://www.walk.example.org",
			"https://walk-the-plot.vercel.app", "https://localhost" })
	void allowedOriginPassesPreflightWithTheWalkTokenHeader(String origin) {
		MvcTestResult result = preflight(origin, "POST", "x-walk-token,content-type");
		assertThat(result).hasStatusOk().hasHeader("Access-Control-Allow-Origin", origin);
		assertThat(result.getResponse().getHeader("Access-Control-Allow-Headers")).containsIgnoringCase("X-Walk-Token");
		assertThat(result.getResponse().getHeader("Access-Control-Allow-Methods")).contains("POST");
		assertThat(result.getResponse().getHeader("Access-Control-Allow-Credentials")).isNull();
	}

	@ParameterizedTest
	@ValueSource(strings = { "https://evil.example.com", "http://walk.example.org", "https://walk.example.org.evil.com",
			"http://localhost:5173", "https://localhost:8443", "null" })
	void otherOriginsAreRefused(String origin) {
		MvcTestResult result = preflight(origin, "POST", "x-walk-token");
		assertThat(result).hasStatus(403).doesNotContainHeader("Access-Control-Allow-Origin");
	}

	@Test
	void actualRequestFromAnAllowedOriginGetsTheHeaderAndTheRequestIdIsReadable() {
		MvcTestResult result = mvc.get().uri("/api/v1/health").header("Origin", "https://localhost").exchange();
		assertThat(result).hasStatusOk().hasHeader("Access-Control-Allow-Origin", "https://localhost");
		assertThat(result.getResponse().getHeader("Access-Control-Expose-Headers")).contains("X-Request-Id");
	}

	@Test
	void actualRequestFromAnotherOriginIsRefused() {
		MvcTestResult result = mvc.get().uri("/api/v1/health").header("Origin", "https://evil.example.com").exchange();
		assertThat(result).hasStatus(403).doesNotContainHeader("Access-Control-Allow-Origin");
	}

	@Test
	void methodsOutsideTheListAreRefused() {
		assertThat(preflight("https://localhost", "TRACE", "content-type")).hasStatus(403);
	}

	@ParameterizedTest
	@ValueSource(strings = { "GET", "PUT", "PATCH", "DELETE" })
	void accountCallsPassPreflight(String method) {
		MvcTestResult result = preflight("https://localhost", method, "x-account-token,content-type");
		assertThat(result).hasStatusOk();
		assertThat(result.getResponse().getHeader("Access-Control-Allow-Headers")).containsIgnoringCase("X-Account-Token");
	}

	@Test
	void sameOriginOrNonBrowserRequestsNeedNoCorsHeaders() {
		assertThat(mvc.get().uri("/api/v1/health")).hasStatusOk().doesNotContainHeader("Access-Control-Allow-Origin");
	}

	@Test
	void wildcardsAndPathsAreRejectedAtStartup() {
		assertThatThrownBy(() -> new CorsProperties(List.of("*"), List.of()).allowedOrigins())
			.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new CorsProperties(List.of("https://*.vercel.app"), List.of()).allowedOrigins())
			.isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new CorsProperties(List.of("https://a.example/path"), List.of()).allowedOrigins())
			.isInstanceOf(IllegalArgumentException.class);
		assertThat(new CorsProperties(List.of("https://a.example/", " "), List.of()).allowedOrigins())
			.containsExactly("https://a.example", "https://localhost");
	}

}
