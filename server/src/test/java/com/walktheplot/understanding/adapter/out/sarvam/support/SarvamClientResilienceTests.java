package com.walktheplot.understanding.adapter.out.sarvam.support;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.http.Fault;
import com.github.tomakehurst.wiremock.stubbing.Scenario;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException.Reason;
import java.net.URI;
import java.time.Duration;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SarvamClientResilienceTests {

	private static final String KEY = "test-key-not-real";

	private final WireMockServer wireMock = new WireMockServer(options().dynamicPort());
	private SarvamClient client;

	@BeforeEach
	void start() {
		wireMock.start();
		client = clientFor(SarvamProperties.defaults(URI.create(wireMock.baseUrl() + "/"), KEY));
	}

	@AfterEach
	void stop() {
		wireMock.stop();
	}

	private static SarvamClient clientFor(SarvamProperties properties) {
		return new SarvamClient(properties, new SarvamResilience(properties));
	}

	@Test
	void sendsTheKeyHeaderAndReturnsTheBody() {
		wireMock.stubFor(post("/v2/systemone").willReturn(okJson("{\"ok\":true}")));

		String body = client.postJson(SarvamProduct.DECISION, "/v2/systemone", "{}", Duration.ofSeconds(1));

		assertThat(body).isEqualTo("{\"ok\":true}");
		wireMock.verify(postRequestedFor(urlEqualTo("/v2/systemone"))
			.withHeader("api-subscription-key", equalTo(KEY))
			.withHeader("Content-Type", equalTo("application/json")));
	}

	@ParameterizedTest
	@CsvSource({
		"400, REJECTED", "402, BUDGET_EXHAUSTED", "403, REJECTED", "404, REJECTED", "422, REJECTED",
		"429, RATE_LIMITED", "500, UNAVAILABLE", "502, UNAVAILABLE", "503, UNAVAILABLE", "504, TIMEOUT"})
	void mapsEveryErrorStatusWithoutLeakingTheBodyAndWithoutRetrying(int status, Reason reason) {
		wireMock.stubFor(post("/x").willReturn(aResponse().withStatus(status).withBody("{\"error\":{\"message\":\"secret detail\"}}")));

		assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ofSeconds(1)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class, e -> {
				assertThat(e.reason()).isEqualTo(reason);
				assertThat(e.getMessage()).doesNotContain("secret").doesNotContain(KEY);
			});
		wireMock.verify(1, postRequestedFor(urlEqualTo("/x")));
	}

	@Test
	void timesOutWithinTheProductTimeout() {
		wireMock.stubFor(post("/x").willReturn(okJson("{}").withFixedDelay(10_000)));

		long start = System.nanoTime();
		assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ofSeconds(5)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.TIMEOUT));
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(1600));
	}

	@Test
	void timesOutWithinTheCallersBudgetWhenThatIsShorter() {
		wireMock.stubFor(post("/x").willReturn(okJson("{}").withFixedDelay(10_000)));

		long start = System.nanoTime();
		assertThatThrownBy(() -> client.postJson(SarvamProduct.SPEECH_TO_TEXT, "/x", "{}", Duration.ofMillis(300)))
			.isInstanceOf(UnderstandingUnavailableException.class);
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(900));
	}

	@Test
	void refusesAtOnceWhenNoBudgetIsLeft() {
		assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ZERO))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.TIMEOUT));
		wireMock.verify(0, postRequestedFor(urlEqualTo("/x")));
	}

	@Test
	void retriesADroppedConnectionOnceWhenEnoughTimeRemains() {
		wireMock.stubFor(post("/x").inScenario("drop").whenScenarioStateIs(Scenario.STARTED)
			.willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)).willSetStateTo("second"));
		wireMock.stubFor(post("/x").inScenario("drop").whenScenarioStateIs("second").willReturn(okJson("{\"n\":2}")));

		String body = client.postJson(SarvamProduct.SPEECH_TO_TEXT, "/x", "{}", Duration.ofMillis(2500));

		assertThat(body).isEqualTo("{\"n\":2}");
		wireMock.verify(2, postRequestedFor(urlEqualTo("/x")));
	}

	@Test
	void doesNotRetryADroppedConnectionWithLessThanTheRetryBudgetLeft() {
		wireMock.stubFor(post("/x").willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

		assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ofMillis(1000)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.UNAVAILABLE));
		wireMock.verify(1, postRequestedFor(urlEqualTo("/x")));
	}

	@Test
	void retriesAtMostOnce() {
		wireMock.stubFor(post("/x").willReturn(aResponse().withFault(Fault.CONNECTION_RESET_BY_PEER)));

		assertThatThrownBy(() -> client.postJson(SarvamProduct.SPEECH_TO_TEXT, "/x", "{}", Duration.ofMillis(2500)))
			.isInstanceOf(UnderstandingUnavailableException.class);
		wireMock.verify(2, postRequestedFor(urlEqualTo("/x")));
	}

	@Test
	void circuitOpensAfterRepeatedFailuresAndThenAnswersFastWithoutCalling() {
		wireMock.stubFor(post("/x").willReturn(aResponse().withStatus(503)));
		for (int i = 0; i < 5; i++) {
			assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ofSeconds(1)))
				.isInstanceOf(UnderstandingUnavailableException.class);
		}
		assertThat(client.resilience().isOpen(SarvamProduct.DECISION)).isTrue();

		long start = System.nanoTime();
		assertThatThrownBy(() -> client.postJson(SarvamProduct.DECISION, "/x", "{}", Duration.ofSeconds(1)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.CIRCUIT_OPEN));
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(50));
		wireMock.verify(5, postRequestedFor(urlEqualTo("/x")));

		// products are isolated: speech still flows while decisions are cut off
		assertThat(client.resilience().isOpen(SarvamProduct.SPEECH_TO_TEXT)).isFalse();
	}

	@Test
	void aFullBulkheadFailsAtOnce() throws Exception {
		SarvamProperties props = new SarvamProperties(URI.create(wireMock.baseUrl()), KEY, null, null, null,
			null, new SarvamProperties.Product(Duration.ofSeconds(2), 1), null, null, null);
		SarvamClient single = clientFor(props);
		wireMock.stubFor(post("/slow").willReturn(okJson("{}").withFixedDelay(800)));

		Thread inFlight = Thread.ofVirtual().start(() ->
			single.postJson(SarvamProduct.DECISION, "/slow", "{}", Duration.ofSeconds(2)));
		Thread.sleep(200);

		assertThatThrownBy(() -> single.postJson(SarvamProduct.DECISION, "/slow", "{}", Duration.ofSeconds(2)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.UNAVAILABLE));
		inFlight.join();
	}

	@Test
	void sendsMultipartWithFieldsAndFile() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{}")));
		MultipartBody body = new MultipartBody().field("model", "saaras:v4").file("file", "a.wav", "audio/wav", new byte[] {1, 2, 3});

		client.postMultipart(SarvamProduct.SPEECH_TO_TEXT, "/speech-to-text", body, Duration.ofSeconds(1));

		wireMock.verify(postRequestedFor(urlEqualTo("/speech-to-text"))
			.withHeader("Content-Type", com.github.tomakehurst.wiremock.client.WireMock.containing("multipart/form-data; boundary="))
			.withRequestBodyPart(new com.github.tomakehurst.wiremock.matching.MultipartValuePatternBuilder()
				.withName("model").withBody(equalTo("saaras:v4")).build()));
	}

	@Test
	void propertiesNeverPrintTheKeyAndPickTheMode() {
		SarvamProperties withKey = SarvamProperties.defaults(null, KEY);
		SarvamProperties without = SarvamProperties.defaults(null, " ");

		assertThat(withKey.toString()).doesNotContain(KEY);
		assertThat(withKey.live()).isTrue();
		assertThat(without.live()).isFalse();
		assertThat(new SarvamProperties(null, KEY, SarvamProperties.Mode.FAKE, null, null, null, null, null, null, null).live())
			.isFalse();
		assertThat(withKey.baseUrl()).isEqualTo(URI.create("https://api.sarvam.ai"));
	}
}
