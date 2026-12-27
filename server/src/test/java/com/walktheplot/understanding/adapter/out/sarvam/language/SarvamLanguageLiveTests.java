package com.walktheplot.understanding.adapter.out.sarvam.language;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.budget.SarvamPrices;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.ComplaintFacts;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * Real Sarvam calls, run only with {@code -Plive} and the key in the environment (never in a file
 * that is committed). One echo line, one short complaint and one 40-character Bulbul call: well
 * under ₹0.20 in all. Prints latency and estimated cost, never the key.
 */
@EnabledIfSystemProperty(named = "wtp.live", matches = "true")
class SarvamLanguageLiveTests {

    private static final SarvamPrices PRICES = new SarvamPrices(new BigDecimal("0.49"), new BigDecimal("2.00"),
        new BigDecimal("10"), new BigDecimal("25"), new BigDecimal("4"));

    private static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    private static final UsageBudget OPEN = new UsageBudget() {
        @Override
        public boolean allows(SarvamProduct product) {
            return true;
        }

        @Override
        public void record(SarvamProduct product, long units) {
            System.out.printf("LIVE spend %s units=%d est=₹%s%n", product, units, PRICES.cost(product, units).toPlainString());
        }
    };

    private SarvamLineWriter writer() {
        return new SarvamLineWriter(SarvamTestClients.client(env("SARVAM_BASE_URL", "https://api.sarvam.ai"),
            env("SARVAM_API_KEY", ""), Duration.ofSeconds(3)), true, new LanguageNames(Map.of()), OPEN,
            (in, out) -> System.out.printf("LIVE spend CHAT in=%d out=%d est=₹%s%n", in, out, PRICES.chat(in, out).toPlainString()),
            new SarvamLineWriter.Settings("sarvam-105b-conversations", 0.2, 400, 800,
                Duration.ofSeconds(2), Duration.ofSeconds(3), true));
    }

    @Test
    void writesAnEchoLine() {
        long start = System.nanoTime();
        Optional<String> line = writer().echoLine(new Transcript("haan, aage ek bada gadda hai aur paani bhara hai"),
            List.of(new Finding(ProblemType.POTHOLE, new Confidence(0.93))), new Language("hi-IN"), Duration.ofSeconds(2));
        System.out.printf("LIVE echo %d ms -> %s%n", (System.nanoTime() - start) / 1_000_000, line.orElse("<empty>"));

        assertThat(line).isPresent();
        assertThat(ReplyGuard.wordCount(line.get())).isLessThanOrEqualTo(15);
    }

    @Test
    void writesAComplaint() {
        long start = System.nanoTime();
        Optional<String> text = writer().complaint(
            new ComplaintFacts(ProblemType.STREETLIGHT, "Gali 3, Shanti Nagar", LocalDate.of(2026, 12, 26), "near the temple"),
            new Language("hi-IN"), Duration.ofSeconds(3));
        System.out.printf("LIVE complaint %d ms -> %s%n", (System.nanoTime() - start) / 1_000_000, text.orElse("<empty>"));

        assertThat(text).isPresent();
    }

    @Test
    void speaksFortyCharactersInTarasVoice() {
        String forty = "Bada gadda, paani bhara. Noted, partner.";
        assertThat(forty).hasSize(40);
        BulbulSpeechSynthesizer bulbul = new BulbulSpeechSynthesizer(SarvamTestClients.client(
            env("SARVAM_BASE_URL", "https://api.sarvam.ai"), env("SARVAM_API_KEY", "")), true, OPEN,
            "bulbul:v4-flash", env("TARA_SPEAKER", "ishita_enhi_companion"), java.util.Map.of());

        long start = System.nanoTime();
        Optional<byte[]> mp3 = bulbul.synthesize(forty, new Language("hi-IN"), Duration.ofSeconds(3));
        System.out.printf("LIVE bulbul %d ms -> %d bytes%n", (System.nanoTime() - start) / 1_000_000, mp3.map(b -> b.length).orElse(0));

        assertThat(mp3).hasValueSatisfying(bytes -> {
            assertThat(bytes.length).isGreaterThan(1_000);
            boolean id3 = bytes[0] == 'I' && bytes[1] == 'D' && bytes[2] == '3';
            boolean frameSync = (bytes[0] & 0xFF) == 0xFF && (bytes[1] & 0xE0) == 0xE0;
            assertThat(id3 || frameSync).as("mp3 header").isTrue();
        });
    }
}
