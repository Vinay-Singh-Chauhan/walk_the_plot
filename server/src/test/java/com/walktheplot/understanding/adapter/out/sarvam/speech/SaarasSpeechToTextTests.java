package com.walktheplot.understanding.adapter.out.sarvam.speech;

import static com.github.tomakehurst.wiremock.client.WireMock.aMultipart;
import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.http.Fault;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamResilience;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException.Reason;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class SaarasSpeechToTextTests {

	private static final Language HINDI = new Language("hi-IN");
	private static final AudioClip CLIP = new AudioClip(new byte[12_000], "audio/webm;codecs=opus");
	private static final Keyterms KEYTERMS = new Keyterms(Map.of(HINDI, List.of("gadda", "kachra", "# comment", "")));

	private final WireMockServer wireMock = new WireMockServer(options().dynamicPort());
	private final RecordingUsageBudget usage = new RecordingUsageBudget();
	private SarvamClient client;

	@BeforeEach
	void start() {
		wireMock.start();
		SarvamProperties properties = SarvamProperties.defaults(URI.create(wireMock.baseUrl()), "test-key");
		client = new SarvamClient(properties, new SarvamResilience(properties));
	}

	@AfterEach
	void stop() {
		wireMock.stop();
	}

	private SaarasSpeechToText saaras(SaarasProperties settings) {
		return new SaarasSpeechToText(client, settings, KEYTERMS, usage);
	}

	@Test
	void sendsSaarasV4CodemixWithLanguageAndKeytermsAndReturnsTheTranscript() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson(
			"{\"request_id\":\"r1\",\"transcript\":\"bada gadda hai\",\"language_code\":\"hi-IN\"}")));

		Transcript transcript = saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofMillis(2500));

		assertThat(transcript.text()).isEqualTo("bada gadda hai");
		wireMock.verify(postRequestedFor(urlEqualTo("/speech-to-text"))
			.withHeader("api-subscription-key", equalTo("test-key"))
			.withRequestBodyPart(aMultipart("model").withBody(equalTo("saaras:v4")).build())
			.withRequestBodyPart(aMultipart("mode").withBody(equalTo("codemix")).build())
			.withRequestBodyPart(aMultipart("language_code").withBody(equalTo("hi-IN")).build())
			.withRequestBodyPart(aMultipart("keyterms").withBody(equalToJson("[\"gadda\",\"kachra\"]")).build())
			.withRequestBodyPart(aMultipart("file").withHeader("Content-Type", equalTo("audio/webm")).build()));
		assertThat(usage.recorded(SarvamProduct.SPEECH_TO_TEXT)).isEqualTo(2);
	}

	@Test
	void autoDetectSendsUnknownAndUnsupportedLanguagesToo() {
		SaarasSpeechToText auto = saaras(new SaarasProperties(null, null, SaarasProperties.LanguageChoice.AUTO));
		SaarasSpeechToText walk = saaras(SaarasProperties.defaults());

		assertThat(auto.languageCode(HINDI)).isEqualTo("unknown");
		assertThat(walk.languageCode(HINDI)).isEqualTo("hi-IN");
		assertThat(walk.languageCode(new Language("ta-IN"))).isEqualTo("ta-IN");
		assertThat(walk.languageCode(new Language("fr-FR"))).isEqualTo("unknown");
	}

	@Test
	void sendsNoKeytermsForLanguagesWithoutAListOrForOlderModels() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{\"transcript\":\"x\"}")));

		saaras(SaarasProperties.defaults()).transcribe(CLIP, new Language("ta-IN"), Duration.ofSeconds(1));
		saaras(new SaarasProperties("saaras:v3", null, null)).transcribe(CLIP, HINDI, Duration.ofSeconds(1));

		assertThat(wireMock.findAll(postRequestedFor(urlEqualTo("/speech-to-text"))))
			.allSatisfy(request -> assertThat(request.getBodyAsString()).doesNotContain("name=\"keyterms\""));
	}

	@ParameterizedTest
	@CsvSource({"400, REJECTED", "402, BUDGET_EXHAUSTED", "403, REJECTED", "429, RATE_LIMITED",
		"500, UNAVAILABLE", "503, UNAVAILABLE"})
	void mapsSaarasErrors(int status, Reason reason) {
		wireMock.stubFor(post("/speech-to-text").willReturn(aResponse().withStatus(status)
			.withBody("{\"error\":{\"message\":\"bada gadda hai\",\"code\":\"x\"}}")));

		assertThatThrownBy(() -> saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofSeconds(1)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class, e -> {
				assertThat(e.reason()).isEqualTo(reason);
				assertThat(e.getMessage()).doesNotContain("gadda");
			});
		assertThat(usage.recorded(SarvamProduct.SPEECH_TO_TEXT)).isZero();
	}

	@Test
	void slowSaarasTimesOutWithinItsLimit() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{\"transcript\":\"x\"}").withFixedDelay(10_000)));

		long start = System.nanoTime();
		assertThatThrownBy(() -> saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofSeconds(10)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.TIMEOUT));
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(3000));
	}

	@Test
	void aDroppedConnectionIsUnavailable() {
		wireMock.stubFor(post("/speech-to-text").willReturn(aResponse().withFault(Fault.EMPTY_RESPONSE)));

		assertThatThrownBy(() -> saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofMillis(1000)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.UNAVAILABLE));
	}

	@Test
	void aReplyWithoutATranscriptIsUnavailable() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{\"request_id\":\"r\"}")));
		assertThatThrownBy(() -> saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofSeconds(1)))
			.isInstanceOfSatisfying(UnderstandingUnavailableException.class,
				e -> assertThat(e.reason()).isEqualTo(Reason.UNAVAILABLE));

		wireMock.stubFor(post("/speech-to-text").willReturn(aResponse().withStatus(200).withBody("<html>")));
		assertThatThrownBy(() -> saaras(SaarasProperties.defaults()).transcribe(CLIP, HINDI, Duration.ofSeconds(1)))
			.isInstanceOf(UnderstandingUnavailableException.class);
	}

	@Test
	void namesTheFileAfterItsType() {
		assertThat(SaarasSpeechToText.mediaType("audio/webm;codecs=opus")).isEqualTo("audio/webm");
		assertThat(SaarasSpeechToText.mediaType(" ")).isEqualTo("application/octet-stream");
		assertThat(SaarasSpeechToText.extension("audio/webm")).isEqualTo(".webm");
		assertThat(SaarasSpeechToText.extension("audio/ogg")).isEqualTo(".ogg");
		assertThat(SaarasSpeechToText.extension("audio/mp4")).isEqualTo(".m4a");
		assertThat(SaarasSpeechToText.extension("audio/aac")).isEqualTo(".aac");
		assertThat(SaarasSpeechToText.extension("audio/mpeg")).isEqualTo(".mp3");
		assertThat(SaarasSpeechToText.extension("audio/wav")).isEqualTo(".wav");
		assertThat(SaarasSpeechToText.extension("audio/flac")).isEqualTo(".flac");
		assertThat(SaarasSpeechToText.extension("audio/amr")).isEqualTo(".amr");
		assertThat(SaarasSpeechToText.extension("audio/unknown")).isEmpty();
	}

	@Test
	void keytermsKeepAtMostFiftyShortTerms() {
		List<String> lines = new ArrayList<>(Collections.nCopies(3, "gadda"));
		lines.add("x".repeat(65));
		for (int i = 0; i < 60; i++) {
			lines.add("term" + i);
		}

		List<String> terms = new Keyterms(Map.of(HINDI, lines)).forLanguage(HINDI);

		assertThat(terms).hasSize(Keyterms.MAX_TERMS).startsWith("gadda", "term0").doesNotHaveDuplicates()
			.allSatisfy(t -> assertThat(t.length()).isLessThanOrEqualTo(64));
		assertThat(Keyterms.none().forLanguage(HINDI)).isEmpty();
	}

	@Test
	void theShippedHindiKeytermsFitSaarasLimits() throws Exception {
		try (var in = getClass().getClassLoader().getResourceAsStream("understanding/keyterms/hi-IN.txt")) {
			List<String> raw = List.of(new String(in.readAllBytes(), java.nio.charset.StandardCharsets.UTF_8).split("\\R"));
			List<String> terms = new Keyterms(Map.of(HINDI, raw)).forLanguage(HINDI);
			long meaningful = raw.stream().map(String::strip).filter(s -> !s.isEmpty() && !s.startsWith("#")).count();

			assertThat(terms).hasSize((int) meaningful).hasSizeLessThanOrEqualTo(50).contains("gadda", "kachra", "naali");
		}
	}
}
