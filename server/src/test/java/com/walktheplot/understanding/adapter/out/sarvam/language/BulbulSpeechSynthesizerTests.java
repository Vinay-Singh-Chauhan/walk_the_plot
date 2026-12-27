package com.walktheplot.understanding.adapter.out.sarvam.language;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.anyRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.anyUrl;
import static com.github.tomakehurst.wiremock.client.WireMock.equalTo;
import static com.github.tomakehurst.wiremock.client.WireMock.matchingJsonPath;
import static com.github.tomakehurst.wiremock.client.WireMock.okJson;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.client.WireMock.postRequestedFor;
import static com.github.tomakehurst.wiremock.client.WireMock.urlEqualTo;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;
import static org.assertj.core.api.Assertions.assertThat;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class BulbulSpeechSynthesizerTests {

    private static final String KEY = "test-key-not-real";
    private static final Language HINDI = new Language("hi-IN");
    private static final byte[] MP3 = {(byte) 0xFF, (byte) 0xFB, (byte) 0x90, 0x44, 0x00, 0x01, 0x02};
    private static final Duration BUDGET = Duration.ofSeconds(3);

    private final WireMockServer wireMock = new WireMockServer(options().dynamicPort());
    private final List<Long> recordedChars = new ArrayList<>();
    private boolean allows = true;
    private final UsageBudget budget = new UsageBudget() {
        @Override
        public boolean allows(SarvamProduct product) {
            assertThat(product).isEqualTo(SarvamProduct.TEXT_TO_SPEECH);
            return allows;
        }

        @Override
        public void record(SarvamProduct product, long units) {
            assertThat(product).isEqualTo(SarvamProduct.TEXT_TO_SPEECH);
            recordedChars.add(units);
        }
    };

    @BeforeEach
    void start() {
        wireMock.start();
    }

    @AfterEach
    void stop() {
        wireMock.stop();
    }

    private BulbulSpeechSynthesizer bulbul(String speaker) {
        return new BulbulSpeechSynthesizer(SarvamTestClients.client(wireMock.baseUrl(), KEY), true, budget,
            "bulbul:v4-flash", speaker, Map.of("ta-IN", "meenakshi_ta_narration"));
    }

    private static String audioReply(String base64) {
        return "{\"request_id\":\"r1\",\"audios\":[\"" + base64 + "\"]}";
    }

    @Test
    void decodesTheMp3AndSendsTheDocumentedRequest() {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech"))
            .willReturn(okJson(audioReply(Base64.getEncoder().encodeToString(MP3)))));

        Optional<byte[]> audio = bulbul("ishita_enhi_companion").synthesize("Bada gadda, noted.", HINDI, BUDGET);

        assertThat(audio).hasValueSatisfying(bytes -> assertThat(bytes).containsExactly(MP3));
        wireMock.verify(postRequestedFor(urlEqualTo("/text-to-speech"))
            .withHeader("api-subscription-key", equalTo(KEY))
            .withRequestBody(matchingJsonPath("$.model", equalTo("bulbul:v4-flash")))
            .withRequestBody(matchingJsonPath("$.speaker", equalTo("ishita_enhi_companion")))
            .withRequestBody(matchingJsonPath("$.language_code", equalTo("hi-IN")))
            .withRequestBody(matchingJsonPath("$.output_audio_codec", equalTo("mp3")))
            .withRequestBody(matchingJsonPath("$.text", equalTo("Bada gadda, noted."))));
        assertThat(recordedChars).containsExactly(18L);
    }

    @Test
    void passesAnyLanguageTagThrough() {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech"))
            .willReturn(okJson(audioReply(Base64.getEncoder().encodeToString(MP3)))));

        bulbul("ishita_enhi_companion").synthesize("vanakkam", new Language("ta-IN"), BUDGET);

        wireMock.verify(postRequestedFor(urlEqualTo("/text-to-speech"))
            .withRequestBody(matchingJsonPath("$.speaker", equalTo("meenakshi_ta_narration")))
            .withRequestBody(matchingJsonPath("$.language_code", equalTo("ta-IN"))));
    }

    @Test
    void makesNoCallWithoutASpeakerOrForTooMuchText() {
        assertThat(bulbul("").synthesize("hello", HINDI, BUDGET)).isEmpty();
        assertThat(bulbul(null).synthesize("hello", HINDI, BUDGET)).isEmpty();
        assertThat(bulbul("Not A Speaker!").synthesize("hello", HINDI, BUDGET)).isEmpty();
        assertThat(bulbul("ishita_enhi_companion").synthesize("a".repeat(2_501), HINDI, BUDGET)).isEmpty();
        assertThat(bulbul("ishita_enhi_companion").synthesize("  ", HINDI, BUDGET)).isEmpty();
        allows = false;
        assertThat(bulbul("ishita_enhi_companion").synthesize("hello", HINDI, BUDGET)).isEmpty();

        wireMock.verify(0, anyRequestedFor(anyUrl()));
    }

    @Test
    void acceptsExactlyTheMaximumLength() {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech"))
            .willReturn(okJson(audioReply(Base64.getEncoder().encodeToString(MP3)))));

        assertThat(bulbul("ishita_enhi_companion").synthesize("a".repeat(2_500), HINDI, BUDGET)).isPresent();
    }

    @ParameterizedTest
    @ValueSource(ints = {400, 402, 403, 429, 500, 503})
    void returnsEmptyOnARejectedCall(int status) {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech")).willReturn(aResponse().withStatus(status)));

        assertThat(bulbul("ishita_enhi_companion").synthesize("hello", HINDI, BUDGET)).isEmpty();
        assertThat(recordedChars).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"{\"audios\":[]}", "{\"audios\":[\"\"]}", "{\"audios\":[\"***not base64***\"]}", "{}", "nope"})
    void returnsEmptyOnAnUnusableReply(String body) {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech")).willReturn(okJson(body)));

        assertThat(bulbul("ishita_enhi_companion").synthesize("hello", HINDI, BUDGET)).isEmpty();
    }

    @Test
    void givesUpWhenTheReplyIsLate() {
        wireMock.stubFor(post(urlEqualTo("/text-to-speech"))
            .willReturn(okJson(audioReply(Base64.getEncoder().encodeToString("x".getBytes(StandardCharsets.UTF_8))))
                .withFixedDelay(2_000)));

        long start = System.nanoTime();
        Optional<byte[]> audio = bulbul("ishita_enhi_companion").synthesize("hello", HINDI, Duration.ofMillis(300));

        assertThat(audio).isEmpty();
        assertThat((System.nanoTime() - start) / 1_000_000).isLessThan(1_000);
    }
}
