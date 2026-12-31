package com.walktheplot.bootstrap.adapter.in.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.bootstrap.adapter.config.CorsFilterConfiguration;
import com.walktheplot.bootstrap.adapter.config.RateLimitConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/**
 * Flood test through the real filter chain with the PRD limits: start walk 30 an hour, voice answers
 * 30 a minute, map 60 a minute, handoff redeem 10 an hour. Each test uses its own client address,
 * so they do not share buckets.
 */
@WebMvcTest(HealthController.class)
@Import({ RateLimitConfiguration.class, CorsFilterConfiguration.class })
@TestPropertySource(properties = "wtp.cors.public-origins=https://walk.example.org")
class RateLimitFloodTests {

	@Autowired
	private MockMvcTester mvc;

	private MvcTestResult post(String uri, String ip) {
		return mvc.post().uri(uri).with(r -> {
			r.setRemoteAddr(ip);
			return r;
		}).contentType(MediaType.APPLICATION_JSON).content("{}").exchange();
	}

	private MvcTestResult get(String uri, String ip) {
		return mvc.get().uri(uri).with(r -> {
			r.setRemoteAddr(ip);
			return r;
		}).exchange();
	}

	private static void assertAllowed(MvcTestResult result) {
		assertThat(result.getResponse().getStatus()).isNotEqualTo(429);
	}

	private static void assertTooManyRequests(MvcTestResult result) {
		assertThat(result).hasStatus(429)
			.hasContentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
			.hasHeader("Retry-After", result.getResponse().getHeader("Retry-After"));
		assertThat(Long.parseLong(result.getResponse().getHeader("Retry-After"))).isPositive();
		assertThat(result).bodyJson().extractingPath("$.code").isEqualTo("RATE_LIMITED");
		assertThat(result).bodyJson().extractingPath("$.status").isEqualTo(429);
		assertThat(result).bodyJson().extractingPath("$.requestId")
			.isEqualTo(result.getResponse().getHeader(RequestIdFilter.HEADER));
		assertThat(result.getResponse().getContentAsByteArray()).isNotEmpty();
	}

	@Test
	void startWalkFloodGets429AfterThirty() {
		for (int i = 0; i < 30; i++) {
			assertAllowed(post("/api/v1/walks", "198.51.100.10"));
		}
		assertTooManyRequests(post("/api/v1/walks", "198.51.100.10"));
		assertAllowed(post("/api/v1/walks", "198.51.100.11"));
	}

	@Test
	void googleSignInFloodGets429AfterThirty() {
		for (int i = 0; i < 30; i++) {
			assertAllowed(post("/api/v1/auth/google", "198.51.100.60"));
		}
		assertTooManyRequests(post("/api/v1/auth/google", "198.51.100.60"));
	}

	@Test
	void voiceAnswerFloodGets429AfterThirtyAcrossWalks() {
		for (int i = 0; i < 30; i++) {
			// Different walks, same address: the per-IP limit still applies.
			assertAllowed(post("/api/v1/walks/walk-" + (i % 4) + "/answers", "198.51.100.20"));
		}
		assertTooManyRequests(post("/api/v1/walks/walk-9/answers", "198.51.100.20"));
		// Tap answers are not limited by this rule.
		assertAllowed(post("/api/v1/walks/walk-9/answers/tap", "198.51.100.20"));
	}

	@Test
	void mapFloodGets429AfterSixty() {
		for (int i = 0; i < 60; i++) {
			assertAllowed(get("/api/v1/reports?bbox=1,2,3,4", "198.51.100.30"));
		}
		assertTooManyRequests(get("/api/v1/reports?bbox=1,2,3,4", "198.51.100.30"));
	}

	@Test
	void handoffRedeemFloodGets429AfterTen() {
		for (int i = 0; i < 10; i++) {
			assertAllowed(post("/api/v1/handoffs/redeem", "198.51.100.40"));
		}
		assertTooManyRequests(post("/api/v1/handoffs/redeem", "198.51.100.40"));
	}

	@Test
	void testerSignupFloodGets429AfterTwenty() {
		for (int i = 0; i < 20; i++) {
			assertAllowed(post("/api/v1/testers", "198.51.100.45"));
		}
		assertTooManyRequests(post("/api/v1/testers", "198.51.100.45"));
	}

	@Test
	void healthIsNeverLimited() {
		for (int i = 0; i < 200; i++) {
			assertThat(get("/api/v1/health", "198.51.100.50")).hasStatusOk();
		}
	}

	@Test
	void a429CarriesCorsHeadersSoTheAppCanReadIt() {
		for (int i = 0; i < 10; i++) {
			post("/api/v1/handoffs/redeem", "198.51.100.60");
		}
		MvcTestResult result = mvc.post().uri("/api/v1/handoffs/redeem").with(r -> {
			r.setRemoteAddr("198.51.100.60");
			return r;
		}).header("Origin", "https://walk.example.org").contentType(MediaType.APPLICATION_JSON).content("{}").exchange();
		assertThat(result).hasStatus(429).hasHeader("Access-Control-Allow-Origin", "https://walk.example.org");
	}

}
