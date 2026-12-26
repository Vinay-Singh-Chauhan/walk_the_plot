package com.walktheplot.understanding;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.equalToJson;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.adapter.out.sarvam.speech.Keyterms;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasProperties;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamProperties;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamResilience;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.application.StreetAnswerEvaluator;
import com.walktheplot.understanding.application.UnderstandAnswerService;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer.Result;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.Lexicons;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.net.URI;
import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** The whole answer path against stubbed Sarvam: slow or failing Sarvam never costs the walker more than 4.5 s. */
class UnderstandAnswerResilienceTests {

	private static final Language HINDI = new Language("hi-IN");
	private static final AudioClip CLIP = new AudioClip(new byte[8_000], "audio/webm");
	private static final QuestionContext QUESTION = new QuestionContext(
		new com.walktheplot.shared.domain.BeatId("Q1"), "Aage raasta kaisa hai?", HINDI, 1);
	private static final Duration BUDGET = Duration.ofMillis(4500);

	private final WireMockServer wireMock = new WireMockServer(options().dynamicPort());
	private final RecordingUsageBudget usage = new RecordingUsageBudget();
	private SarvamClient client;
	private UnderstandAnswerService understand;

	@BeforeEach
	void start() {
		wireMock.start();
		SarvamProperties properties = SarvamProperties.defaults(URI.create(wireMock.baseUrl()), "test-key");
		client = new SarvamClient(properties, new SarvamResilience(properties));
		KeywordFallbacks keywords = new KeywordFallbacks(Map.of(HINDI, Lexicons.load("hi-IN")));
		StreetAnswerEvaluator street = new StreetAnswerEvaluator(new PrismProblemClassifier(client, usage), keywords,
			DecisionPolicy.defaults(), usage, properties.decision().timeout(), Duration.ofMillis(150));
		understand = new UnderstandAnswerService(
			new SaarasSpeechToText(client, SaarasProperties.defaults(), Keyterms.none(), usage),
			java.util.List.of(street), usage, BUDGET, properties.speech().timeout());
	}

	@AfterEach
	void stop() {
		wireMock.stop();
	}

	private void saarasHears(String text) {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{\"transcript\":\"" + text + "\"}")));
	}

	private Result answer() {
		return understand.understand(CLIP, QUESTION, EvaluatorType.STREET, BUDGET);
	}

	@Test
	void whenSaarasTakesTenSecondsTheAnswerIsNeedsTapWithinTheBudget() {
		wireMock.stubFor(post("/speech-to-text").willReturn(okJson("{\"transcript\":\"gadda hai\"}").withFixedDelay(10_000)));

		long start = System.nanoTime();
		Result result = answer();
		Duration took = Duration.ofNanos(System.nanoTime() - start);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(result.transcript()).isNull();
		assertThat(took).isLessThan(BUDGET);
		assertThat(took).isLessThan(Duration.ofMillis(3000));
	}

	@Test
	void prismClassifiesTwoProblemsAndTheFirstNamedPicksTheClue() {
		saarasHears("bada gadda hai, light bhi band hai");
		wireMock.stubFor(post("/v2/systemone").willReturn(okJson("""
			{"answers":{"pothole":{"type":"noul","noul":0.93},"garbage":{"type":"noul","noul":0.02},
			 "streetlight":{"type":"noul","noul":0.9},
			 "overall":{"type":"choice","choice":"problem","confidence":0.9,
			   "probabilities":{"problem":0.95,"clear":0.01,"unclear":0.02,"stop":0.02}}},
			 "usage":{"input_tokens":300,"output_tokens":0}}""")));

		Result result = answer();

		assertThat(result.assessment().outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(result.assessment().findings()).extracting(Finding::type)
			.containsExactly(ProblemType.POTHOLE, ProblemType.STREETLIGHT);
		assertThat(result.assessment().clueKey()).isEqualTo(ClueKey.POTHOLE);
		assertThat(usage.recorded(SarvamProduct.SPEECH_TO_TEXT)).isEqualTo(2);
		assertThat(usage.recorded(SarvamProduct.DECISION)).isEqualTo(300);
		wireMock.verify(postRequestedFor(urlEqualTo("/v2/systemone"))
			.withRequestBody(equalToJson("{\"state\":{\"answer\":\"bada gadda hai, light bhi band hai\"}}", true, true)));
	}

	@ParameterizedTest
	@ValueSource(ints = {422, 503, 429, 402, 403})
	void prismFailureFallsBackToKeywords(int status) {
		wireMock.stubFor(post("/v2/systemone").willReturn(aResponse().withStatus(status)));

		saarasHears("gadda nahi hai");
		Result denied = answer();
		saarasHears("bada gadda hai, light bhi band hai");
		Result twoProblems = answer();

		assertThat(denied.assessment().findings()).isEmpty();
		assertThat(denied.assessment().outcome()).isEqualTo(Outcome.CLEAR);
		assertThat(twoProblems.assessment().findings()).extracting(Finding::type)
			.containsExactly(ProblemType.POTHOLE, ProblemType.STREETLIGHT);
	}

	@Test
	void slowPrismFallsBackToKeywordsInTime() {
		saarasHears("kachra pada hai");
		wireMock.stubFor(post("/v2/systemone").willReturn(okJson("{}").withFixedDelay(5_000)));

		long start = System.nanoTime();
		Result result = answer();

		assertThat(result.assessment().findings()).extracting(Finding::type).containsExactly(ProblemType.GARBAGE);
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(2000));
	}

	@ParameterizedTest
	@ValueSource(ints = {400, 402, 403, 429, 500, 503})
	void saarasErrorsAskForATap(int status) {
		wireMock.stubFor(post("/speech-to-text").willReturn(aResponse().withStatus(status)));

		assertThat(answer().assessment()).isEqualTo(Assessment.needsTap());
		wireMock.verify(0, postRequestedFor(urlEqualTo("/v2/systemone")));
	}

	@Test
	void anOpenSaarasCircuitReturnsTapsAtOnce() {
		wireMock.stubFor(post("/speech-to-text").willReturn(aResponse().withStatus(503)));
		for (int i = 0; i < 5; i++) {
			answer();
		}
		assertThat(client.resilience().isOpen(SarvamProduct.SPEECH_TO_TEXT)).isTrue();

		long start = System.nanoTime();
		Result result = answer();

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(Duration.ofNanos(System.nanoTime() - start)).isLessThan(Duration.ofMillis(100));
		wireMock.verify(5, postRequestedFor(urlEqualTo("/speech-to-text")));
	}

	@Test
	void aBlankTranscriptAsksForATap() {
		saarasHears("");

		Result result = answer();

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		wireMock.verify(0, postRequestedFor(urlEqualTo("/v2/systemone")));
	}
}
