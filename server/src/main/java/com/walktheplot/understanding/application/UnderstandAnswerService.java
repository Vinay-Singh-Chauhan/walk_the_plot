package com.walktheplot.understanding.application;

import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.in.AnswerEvaluator;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.SpeechToText;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.AudioClip;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.time.Duration;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.LongSupplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Speech to a verdict inside one budget (4.5 s on the answer path): Saaras gets at most 2.5 s, the
 * evaluator gets what is left. Saaras failing, a blank transcript, an exhausted budget or a spending
 * cap all return NEEDS_TAP, never an exception. Holds no transaction and stores nothing.
 */
public final class UnderstandAnswerService implements UnderstandAnswer {

	private static final Logger log = LoggerFactory.getLogger(UnderstandAnswerService.class);

	private final SpeechToText speechToText;
	private final Map<EvaluatorType, AnswerEvaluator> evaluators = new EnumMap<>(EvaluatorType.class);
	private final UsageBudget usage;
	private final Duration overallBudget;
	private final Duration speechTimeout;
	private final LongSupplier nanoTime;

	public UnderstandAnswerService(SpeechToText speechToText, List<AnswerEvaluator> evaluators, UsageBudget usage,
								   Duration overallBudget, Duration speechTimeout) {
		this(speechToText, evaluators, usage, overallBudget, speechTimeout, System::nanoTime);
	}

	UnderstandAnswerService(SpeechToText speechToText, List<AnswerEvaluator> evaluators, UsageBudget usage,
							Duration overallBudget, Duration speechTimeout, LongSupplier nanoTime) {
		this.speechToText = Objects.requireNonNull(speechToText, "speech to text");
		evaluators.forEach(evaluator -> this.evaluators.put(evaluator.type(), evaluator));
		this.usage = Objects.requireNonNull(usage, "usage");
		this.overallBudget = Objects.requireNonNull(overallBudget, "overall budget");
		this.speechTimeout = Objects.requireNonNull(speechTimeout, "speech timeout");
		this.nanoTime = nanoTime;
	}

	@Override
	public Result understand(AudioClip clip, QuestionContext context, EvaluatorType evaluator, Duration budget) {
		long start = nanoTime.getAsLong();
		long deadline = start + min(overallBudget, budget).toNanos();
		try {
			return run(clip, context, evaluator, deadline);
		} catch (RuntimeException e) {
			log.warn("understanding failed type={}", e.getClass().getSimpleName());
			return new Result(Assessment.needsTap(), null);
		}
	}

	private Result run(AudioClip clip, QuestionContext context, EvaluatorType type, long deadline) {
		if (clip == null || context == null) {
			return new Result(Assessment.needsTap(), null);
		}
		AnswerEvaluator evaluator = evaluators.get(type);
		if (evaluator == null) {
			log.info("understanding skipped reason=NO_EVALUATOR evaluator={}", type);
			return new Result(Assessment.needsTap(), null);
		}
		if (!usage.allows(SarvamProduct.SPEECH_TO_TEXT)) {
			log.info("understanding skipped reason=BUDGET");
			return new Result(Assessment.needsTap(), null);
		}
		Duration left = remaining(deadline);
		if (left.isZero()) {
			return new Result(Assessment.needsTap(), null);
		}
		Transcript transcript;
		try {
			transcript = speechToText.transcribe(clip, context.language(), min(speechTimeout, left));
		} catch (UnderstandingUnavailableException e) {
			log.info("understanding fell back to taps reason={}", e.reason());
			return new Result(Assessment.needsTap(), null);
		}
		if (transcript == null || transcript.isBlank()) {
			return new Result(Assessment.needsTap(), transcript);
		}
		left = remaining(deadline);
		if (left.isZero()) {
			log.info("understanding fell back to taps reason=NO_TIME");
			return new Result(Assessment.needsTap(), transcript);
		}
		return new Result(evaluator.evaluate(transcript, context, left), transcript);
	}

	private Duration remaining(long deadline) {
		long left = deadline - nanoTime.getAsLong();
		return left <= 0 ? Duration.ZERO : Duration.ofNanos(left);
	}

	private static Duration min(Duration a, Duration b) {
		if (b == null || b.isNegative()) {
			return a;
		}
		return a.compareTo(b) <= 0 ? a : b;
	}
}
