package com.walktheplot.bootstrap.adapter.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.bootstrap.adapter.in.web.RequestIdFilter;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.boot.json.JsonWriter;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.context.annotation.Configuration;

/**
 * The real logback-spring.xml and application.yaml, with no database or web server: whatever code
 * logs, tokens, keys, coordinates and transcripts never reach the output.
 */
@ExtendWith(OutputCaptureExtension.class)
@SpringBootTest(classes = LogRedactionTests.NoBeans.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
class LogRedactionTests {

	@Configuration(proxyBeanMethods = false)
	static class NoBeans {

	}

	private static final Logger log = LoggerFactory.getLogger(LogRedactionTests.class);

	// Built from parts so the pre-commit key check does not flag this obviously fake value.
	private static final String KEY = "sk" + "_live_9f8e7d6c5b4a3210fedcba";

	private static final String TOKEN = "wt_Zx81kQpLmN0rStUvWxYz12345"; // gitleaks:allow (fake test value)

	private static final String TRANSCRIPT = "bada gadda hai mere ghar ke saamne";

	// The shape of a Google ID token, made here so no token-like text sits in the repo.
	private static final String ID_TOKEN = part("{\"alg\":\"RS256\"}") + "." + part("{\"sub\":\"1101694\"}") + "."
			+ part("signature");

	private static String part(String text) {
		return Base64.getUrlEncoder().withoutPadding().encodeToString(text.getBytes(StandardCharsets.UTF_8));
	}

	@AfterEach
	void clearMdc() {
		MDC.clear();
	}

	@Test
	void privateDataNeverReachesTheJsonLog(CapturedOutput output) {
		MDC.put(RequestIdFilter.MDC_KEY, "req_feedface12345678");
		MDC.put("lat", "12.971598");
		MDC.put("X-Walk-Token", TOKEN);

		log.info("calling sarvam with api-subscription-key: {} and X-Walk-Token={}", KEY, TOKEN);
		log.info("answer transcript=\"{}\" at lat=12.971598, lng=77.594566", TRANSCRIPT);
		log.info("X-Account-Token: {} idToken={}", TOKEN, ID_TOKEN);
		log.info("could not parse {}", ID_TOKEN);
		log.atInfo().addKeyValue("googleSub", "110169484474386276334").log("signed in");
		log.info("point {}", "12.971598, 77.594566");
		log.info("Detail: Key (email)=({}) already exists.", "asha.rao@example.com");
		log.atInfo().addKeyValue("transcript", TRANSCRIPT).addKeyValue("lng", 77.594566).addKeyValue("token", TOKEN)
			.addKeyValue("beatId", "Q1").log("answer understood");
		log.warn("Sarvam call failed", new IllegalStateException("401 for Authorization: Bearer " + TOKEN));

		String out = output.getOut();
		assertThat(out).contains("answer understood", "\"beatId\":\"Q1\"", "req_feedface12345678", "[REDACTED]")
			.doesNotContain(KEY, TOKEN, TRANSCRIPT, "eyJ", "110169484474386276334", "12.971598", "77.594566", "77.59", "asha.rao");
		// One JSON object per line.
		out.lines().filter(line -> line.contains("answer understood")).forEach(line -> assertThat(line).startsWith("{"));
	}

	@Test
	void sensitiveMemberNamesAreDroppedWhateverTheirValue() {
		JsonWriter<Object> writer = JsonWriter.of(members -> {
			members.add("message", "ok");
			members.add("lat", 12.97);
			members.add("accuracyM", 8);
			members.add("walkToken", "anything");
			members.add("transcript", "kachra hai");
			members.add("steps", 420);
			new LoggingRedactionCustomizer().customize(members);
		});
		String json = writer.writeToString(new Object());
		assertThat(json).isEqualTo(
				"{\"message\":\"ok\",\"lat\":\"[REDACTED]\",\"accuracyM\":\"[REDACTED]\",\"walkToken\":\"[REDACTED]\","
						+ "\"transcript\":\"[REDACTED]\",\"steps\":420}");
	}

	@Test
	void scrubsFreeTextPatterns() {
		assertThat(LoggingRedaction.scrub("key sk_abc123XYZ_def end")).isEqualTo("key sk_[REDACTED] end");
		assertThat(LoggingRedaction.scrub("{\"lat\":12.9716,\"lng\":-77.5946}"))
			.isEqualTo("{\"lat\":[REDACTED],\"lng\":[REDACTED]}");
		assertThat(LoggingRedaction.scrub("transcript: light band hai, beat=Q2"))
			.isEqualTo("transcript: [REDACTED], beat=Q2");
		assertThat(LoggingRedaction.scrub("password=hunter2&x=1")).isEqualTo("password=[REDACTED]&x=1");
		assertThat(LoggingRedaction.scrub("steps=420 beat=Q1 outcome=PROBLEM"))
			.isEqualTo("steps=420 beat=Q1 outcome=PROBLEM");
	}

}
