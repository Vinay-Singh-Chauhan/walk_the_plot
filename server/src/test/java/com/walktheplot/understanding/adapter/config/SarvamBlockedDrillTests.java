package com.walktheplot.understanding.adapter.config;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.anyUrl;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.ComplaintFacts;
import com.walktheplot.understanding.domain.QuestionContext;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.client.RestTestClient;

/**
 * C5 failure drill, server side: with Sarvam unreachable or refusing our key, every Sarvam port gives
 * its safe answer within its time budget (empty line, no audio, NEEDS_TAP) and the server stays healthy.
 * Results are written up in quality/drills/2026-12-26.md.
 */
class SarvamBlockedDrillTests {

    private static final Language HINDI = new Language("hi-IN");
    private static final Transcript ANSWER = new Transcript("aage bada gadda hai");
    private static final List<Finding> POTHOLE = List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.9)));
    private static final ComplaintFacts FACTS =
        new ComplaintFacts(ProblemType.POTHOLE, "Gali 3", LocalDate.of(2026, 12, 26), "");

    abstract static class Drill {

        @Autowired
        LineWriter lineWriter;

        @Autowired
        SpeechSynthesizer speech;

        @Autowired
        UnderstandAnswer understand;

        @Autowired
        RestTestClient client;

        static long millis(Supplier<?> call, Object[] result) {
            long start = System.nanoTime();
            result[0] = call.get();
            return (System.nanoTime() - start) / 1_000_000;
        }

        @Test
        void echoLineIsEmptyWithinItsBudget() {
            Object[] result = new Object[1];
            long ms = millis(() -> lineWriter.echoLine(ANSWER, POTHOLE, HINDI, Duration.ofMillis(2500)), result);
            assertThat(result[0]).isEqualTo(java.util.Optional.empty());
            assertThat(ms).isLessThan(2_500);
        }

        @Test
        void complaintIsEmptySoTheFixedTemplateIsUsed() {
            Object[] result = new Object[1];
            long ms = millis(() -> lineWriter.complaint(FACTS, HINDI, Duration.ofSeconds(3)), result);
            assertThat(result[0]).isEqualTo(java.util.Optional.empty());
            assertThat(ms).isLessThan(3_500);
        }

        @Test
        void liveSpeechIsEmptySoRecordedAudioPlays() {
            Object[] result = new Object[1];
            long ms = millis(() -> speech.synthesize("Bada gadda, noted.", HINDI, Duration.ofSeconds(3)), result);
            assertThat(result[0]).isEqualTo(java.util.Optional.empty());
            assertThat(ms).isLessThan(3_500);
        }

        @Test
        void anAnswerNeedsATapWithinTheAnswerBudget() {
            Object[] result = new Object[1];
            long ms = millis(() -> understand.understand(new AudioClip(new byte[] {1, 2, 3}, "audio/webm"),
                new QuestionContext(new BeatId("b3"), "Aage raasta kaisa hai?", HINDI, 1),
                EvaluatorType.STREET, Duration.ofMillis(4500)), result);
            assertThat(((UnderstandAnswer.Result) result[0]).assessment().outcome()).isEqualTo(Outcome.NEEDS_TAP);
            assertThat(ms).isLessThan(5_000);
        }

        @Test
        void theServerStaysHealthy() {
            client.get().uri("/api/v1/health").exchange().expectStatus().isOk();
            client.get().uri("/actuator/health").exchange().expectStatus().isOk();
        }
    }

    /** Bad host: SARVAM_BASE_URL points at a port where nothing listens. */
    @Nested
    @Import(TestcontainersConfiguration.class)
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "wtp.sarvam.base-url=http://127.0.0.1:9",
        "wtp.sarvam.api-key=drill-not-a-real-key"})
    @AutoConfigureRestTestClient
    class DeadPort extends Drill {
    }

    /** Network gone: a non-routable address, so the connection hangs instead of being refused. */
    @Nested
    @Import(TestcontainersConfiguration.class)
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "wtp.sarvam.base-url=http://10.255.255.1:81",
        "wtp.sarvam.api-key=drill-not-a-real-key"})
    @AutoConfigureRestTestClient
    class NetworkBlackHole extends Drill {
    }

    static final WireMockServer REFUSING = new WireMockServer(options().dynamicPort());

    static {
        REFUSING.start();
        REFUSING.stubFor(post(anyUrl()).willReturn(aResponse().withStatus(403)
            .withHeader("Content-Type", "application/json")
            .withBody("{\"error\":{\"message\":\"Invalid API key\",\"code\":\"invalid_api_key_error\"}}")));
    }

    @AfterAll
    static void stopRefusing() {
        REFUSING.stop();
    }

    static final WireMockServer UNTOUCHED = new WireMockServer(options().dynamicPort());

    static {
        UNTOUCHED.start();
    }

    @AfterAll
    static void stopUntouched() {
        UNTOUCHED.stop();
    }

    /** Daily cap reached: nothing is sent to Sarvam at all. */
    @Nested
    @Import(TestcontainersConfiguration.class)
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "wtp.sarvam.api-key=drill-not-a-real-key",
        "wtp.sarvam.daily-cap-inr=0"})
    @AutoConfigureRestTestClient
    class CapReached extends Drill {

        @DynamicPropertySource
        static void sarvam(DynamicPropertyRegistry registry) {
            registry.add("wtp.sarvam.base-url", UNTOUCHED::baseUrl);
        }

        @Test
        void sendsNothingToSarvam() {
            lineWriter.echoLine(ANSWER, POTHOLE, HINDI, Duration.ofSeconds(2));
            lineWriter.complaint(FACTS, HINDI, Duration.ofSeconds(3));
            speech.synthesize("Bada gadda, noted.", HINDI, Duration.ofSeconds(3));

            assertThat(UNTOUCHED.getAllServeEvents()).isEmpty();
        }
    }

    /** Bad key: Sarvam answers 403 to everything. */
    @Nested
    @Import(TestcontainersConfiguration.class)
    @SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties =
        "wtp.sarvam.api-key=drill-not-a-real-key")
    @AutoConfigureRestTestClient
    class BadKey extends Drill {

        @DynamicPropertySource
        static void sarvam(DynamicPropertyRegistry registry) {
            registry.add("wtp.sarvam.base-url", REFUSING::baseUrl);
        }
    }
}
