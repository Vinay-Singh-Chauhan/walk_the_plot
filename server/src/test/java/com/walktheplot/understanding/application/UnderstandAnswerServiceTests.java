package com.walktheplot.understanding.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.in.AnswerEvaluator;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer.Result;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class UnderstandAnswerServiceTests {

	private static final AudioClip CLIP = new AudioClip(new byte[] {1, 2, 3}, "audio/webm");
	private static final Duration OVERALL = Duration.ofMillis(4500);
	private static final Duration SPEECH = Duration.ofMillis(2500);

	private final RecordingUsageBudget usage = new RecordingUsageBudget();
	private final AtomicLong now = new AtomicLong();
	private final List<Duration> speechBudgets = new ArrayList<>();
	private final List<Duration> evaluatorBudgets = new ArrayList<>();

	private SpeechToText hears(String text, Duration takes) {
		return (clip, language, budget) -> {
			speechBudgets.add(budget);
			now.addAndGet(takes.toNanos());
			return text == null ? null : new Transcript(text);
		};
	}

	private AnswerEvaluator street() {
		return new AnswerEvaluator() {
			@Override
			public EvaluatorType type() {
				return EvaluatorType.STREET;
			}

			@Override
			public Assessment evaluate(Transcript transcript, QuestionContext context, Duration budget) {
				evaluatorBudgets.add(budget);
				return StreetAnswerEvaluatorTests.KEYWORDS.forLanguage(context.language())
					.assess(transcript.text(), context.attempt());
			}
		};
	}

	private UnderstandAnswerService service(SpeechToText speech) {
		return new UnderstandAnswerService(speech, List.of(street()), usage, OVERALL, SPEECH, now::get);
	}

	@Test
	void transcribesThenEvaluatesWithWhatIsLeft() {
		Result result = service(hears("bada gadda hai, light bhi band hai", Duration.ofMillis(1200)))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(result.assessment().outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(result.assessment().findings()).hasSize(2);
		assertThat(result.transcript().text()).isEqualTo("bada gadda hai, light bhi band hai");
		assertThat(speechBudgets).containsExactly(SPEECH);
		assertThat(evaluatorBudgets).containsExactly(Duration.ofMillis(3300));
	}

	@Test
	void aShorterCallerBudgetWins() {
		service(hears("sab theek", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, Duration.ofSeconds(2));

		assertThat(speechBudgets).containsExactly(Duration.ofSeconds(2));
		assertThat(evaluatorBudgets).containsExactly(Duration.ofSeconds(2));
	}

	@Test
	void aNullBudgetMeansTheOverallBudget() {
		service(hears("sab theek", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, null);

		assertThat(evaluatorBudgets).containsExactly(OVERALL);
	}

	@Test
	void saarasFailureAsksForATapWithNoTranscript() {
		SpeechToText failing = (clip, language, budget) -> {
			throw new UnderstandingUnavailableException(UnderstandingUnavailableException.Reason.TIMEOUT, "slow");
		};

		Result result = service(failing).understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(result.transcript()).isNull();
	}

	@Test
	void anUnexpectedErrorAlsoAsksForATap() {
		SpeechToText broken = (clip, language, budget) -> {
			throw new IllegalStateException("boom");
		};

		Result result = service(broken).understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
	}

	@Test
	void aBlankOrMissingTranscriptAsksForATap() {
		Result blank = service(hears("   ", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);
		Result missing = service(hears(null, Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(blank.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(blank.transcript().isBlank()).isTrue();
		assertThat(missing.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(evaluatorBudgets).isEmpty();
	}

	@Test
	void noTimeLeftAfterSpeechAsksForATap() {
		Result result = service(hears("gadda hai", Duration.ofMillis(4600)))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(result.transcript().text()).isEqualTo("gadda hai");
		assertThat(evaluatorBudgets).isEmpty();
	}

	@Test
	void noBudgetAtAllSkipsSaaras() {
		Result result = service(hears("gadda hai", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, Duration.ZERO);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(speechBudgets).isEmpty();
	}

	@Test
	void aSpendingCapOnSpeechAsksForATapWithoutCalling() {
		usage.deny(SarvamProduct.SPEECH_TO_TEXT);

		Result result = service(hears("gadda hai", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(speechBudgets).isEmpty();
	}

	@Test
	void anEvaluatorWeHaveNotBuiltAsksForATap() {
		Result result = service(hears("gadda hai", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.EXAM, OVERALL);

		assertThat(result.assessment()).isEqualTo(Assessment.needsTap());
		assertThat(speechBudgets).isEmpty();
	}

	@Test
	void missingInputAsksForATap() {
		UnderstandAnswerService service = service(hears("gadda hai", Duration.ZERO));

		assertThat(service.understand(null, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL).assessment())
			.isEqualTo(Assessment.needsTap());
		assertThat(service.understand(CLIP, null, EvaluatorType.STREET, OVERALL).assessment())
			.isEqualTo(Assessment.needsTap());
	}

	@Test
	void theSecondUnclearAnswerAsksForATap() {
		UnderstandAnswerService service = service(hears("hmm", Duration.ZERO));

		assertThat(service.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL)
			.assessment().outcome()).isEqualTo(Outcome.UNCLEAR);
		assertThat(service.understand(CLIP, StreetAnswerEvaluatorTests.question(2), EvaluatorType.STREET, OVERALL)
			.assessment().outcome()).isEqualTo(Outcome.NEEDS_TAP);
	}

	@Test
	void theStopPhraseStops() {
		assertThat(service(hears("bas karo, ruko", Duration.ZERO))
			.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL)
			.assessment().outcome()).isEqualTo(Outcome.STOP);
	}

	@Test
	void thePublicConstructorUsesTheRealClock() {
		UnderstandAnswerService service = new UnderstandAnswerService(hears("sab theek", Duration.ZERO), List.of(street()),
			usage, OVERALL, SPEECH);

		assertThat(service.understand(CLIP, StreetAnswerEvaluatorTests.question(1), EvaluatorType.STREET, OVERALL)
			.assessment().outcome()).isEqualTo(Outcome.CLEAR);
	}
}
