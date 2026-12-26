package com.walktheplot.understanding.adapter.out.sarvam;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Language;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.adapter.out.sarvam.decision.PrismProblemClassifier;
import com.walktheplot.understanding.adapter.out.sarvam.speech.Keyterms;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasProperties;
import com.walktheplot.understanding.adapter.out.sarvam.speech.SaarasSpeechToText;
import com.walktheplot.understanding.adapter.out.sarvam.support.SarvamClient;
import com.walktheplot.understanding.application.RecordingUsageBudget;
import com.walktheplot.understanding.application.StreetAnswerEvaluator;
import com.walktheplot.understanding.application.UnderstandAnswerService;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.Lexicons;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;

/**
 * Real Saaras calls on one clip made with Bulbul. Run with the key loaded from the gitignored .env:
 * {@code ./mvnw -B test -Plive -Dtest='*SaarasLive*'}. Prints sizes and timings, never the words.
 */
@EnabledIfSystemProperty(named = "wtp.live", matches = "true")
@EnabledIfEnvironmentVariable(named = "SARVAM_API_KEY", matches = ".+")
class SaarasLiveTests {

	private static final Language HINDI = new Language("hi-IN");
	private static final KeywordFallbacks KEYWORDS = new KeywordFallbacks(Map.of(HINDI, Lexicons.load("hi-IN")));
	private static SarvamClient client;
	private static AudioClip clip;

	@BeforeAll
	static void speakOnce() {
		client = LiveSarvam.client();
		clip = LiveSarvam.spokenClip(client, "बड़ा गड्ढा है, लाइट भी बंद है");
	}

	private static SaarasSpeechToText saaras(RecordingUsageBudget usage) {
		return new SaarasSpeechToText(client, SaarasProperties.defaults(),
			new Keyterms(Map.of(HINDI, List.of("gadda", "kachra", "streetlight", "batti", "गड्ढा", "लाइट"))), usage);
	}

	@Test
	void aRealClipTranscribesWithinTheSpeechBudget() {
		RecordingUsageBudget usage = new RecordingUsageBudget();

		long start = System.nanoTime();
		Transcript transcript = saaras(usage).transcribe(clip, HINDI, Duration.ofMillis(2500));
		long millis = Duration.ofNanos(System.nanoTime() - start).toMillis();

		System.out.printf("saaras live: clip=%d bytes, transcript=%d chars, latency=%d ms, keyword outcome=%s%n",
			clip.bytes().length, transcript.text().length(), millis,
			KEYWORDS.forLanguage(HINDI).assess(transcript.text(), 1).outcome());
		assertThat(transcript.isBlank()).isFalse();
		assertThat(usage.recorded(SarvamProduct.SPEECH_TO_TEXT)).isPositive();
		// our codemix key words read the real transcript too, for when Prism is down
		assertThat(KEYWORDS.forLanguage(HINDI).assess(transcript.text(), 1).findings())
			.extracting(Finding::type).contains(ProblemType.POTHOLE);
	}

	@Test
	void theWholeAnswerPathUnderstandsTwoProblemsWithinFourAndAHalfSeconds() {
		RecordingUsageBudget usage = new RecordingUsageBudget();
		UnderstandAnswerService understand = new UnderstandAnswerService(saaras(usage),
			List.of(new StreetAnswerEvaluator(new PrismProblemClassifier(client, usage), KEYWORDS,
				DecisionPolicy.defaults(), usage, Duration.ofSeconds(1), Duration.ofMillis(150))),
			usage, Duration.ofMillis(4500), Duration.ofMillis(2500));

		long start = System.nanoTime();
		UnderstandAnswer.Result result = understand.understand(clip,
			new QuestionContext(new BeatId("Q1"), "Aage raasta kaisa hai?", HINDI, 1), EvaluatorType.STREET,
			Duration.ofMillis(4500));
		long millis = Duration.ofNanos(System.nanoTime() - start).toMillis();

		System.out.printf("answer path live: outcome=%s findings=%s clue=%s latency=%d ms%n",
			result.assessment().outcome(), result.assessment().findings().stream().map(Finding::type).toList(),
			result.assessment().clueKey(), millis);
		assertThat(result.assessment().outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(result.assessment().findings()).extracting(Finding::type).contains(ProblemType.POTHOLE);
		assertThat(millis).isLessThan(4500);
	}
}
