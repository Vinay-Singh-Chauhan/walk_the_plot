package com.walktheplot.understanding.application;

import com.walktheplot.shared.domain.EvaluatorType;
import com.walktheplot.shared.domain.Transcript;
import com.walktheplot.understanding.application.port.in.AnswerEvaluator;
import com.walktheplot.understanding.application.port.out.ProblemClassifier;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.understanding.domain.DecisionPolicy;
import com.walktheplot.understanding.domain.KeywordFallback;
import com.walktheplot.understanding.domain.KeywordFallbacks;
import com.walktheplot.understanding.domain.ProblemProbabilities;
import com.walktheplot.understanding.domain.QuestionContext;
import com.walktheplot.understanding.domain.SarvamProduct;
import com.walktheplot.understanding.domain.UnderstandingUnavailableException;
import java.time.Duration;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Street answers: Prism's probabilities through our {@link DecisionPolicy}. When Prism is unavailable,
 * too slow, out of budget or out of time, our key-word reading decides instead, and that reading asks
 * for a tap whenever it is unsure. Never throws.
 */
public final class StreetAnswerEvaluator implements AnswerEvaluator {

	private static final Logger log = LoggerFactory.getLogger(StreetAnswerEvaluator.class);

	private final ProblemClassifier classifier;
	private final KeywordFallbacks keywords;
	private final DecisionPolicy policy;
	private final UsageBudget usage;
	private final Duration decisionTimeout;
	private final Duration minDecisionBudget;

	public StreetAnswerEvaluator(ProblemClassifier classifier, KeywordFallbacks keywords, DecisionPolicy policy,
								 UsageBudget usage, Duration decisionTimeout, Duration minDecisionBudget) {
		this.classifier = Objects.requireNonNull(classifier, "classifier");
		this.keywords = Objects.requireNonNull(keywords, "keywords");
		this.policy = Objects.requireNonNull(policy, "policy");
		this.usage = Objects.requireNonNull(usage, "usage");
		this.decisionTimeout = Objects.requireNonNull(decisionTimeout, "decision timeout");
		this.minDecisionBudget = Objects.requireNonNull(minDecisionBudget, "min decision budget");
	}

	@Override
	public EvaluatorType type() {
		return EvaluatorType.STREET;
	}

	@Override
	public Assessment evaluate(Transcript transcript, QuestionContext context, Duration budget) {
		if (transcript == null || transcript.isBlank() || context == null) {
			return Assessment.needsTap();
		}
		KeywordFallback fallback = keywords.forLanguage(context.language());
		Duration forPrism = budget == null || budget.compareTo(decisionTimeout) > 0 ? decisionTimeout : budget;
		if (forPrism.compareTo(minDecisionBudget) < 0) {
			log.info("decision by keywords reason=NO_TIME");
			return fallback.assess(transcript.text(), context.attempt());
		}
		try {
			if (!usage.allows(SarvamProduct.DECISION)) {
				log.info("decision by keywords reason=BUDGET");
				return fallback.assess(transcript.text(), context.attempt());
			}
			ProblemProbabilities probabilities = classifier.classify(transcript, context, forPrism);
			Assessment decided = policy.decide(probabilities, fallback.mentionOrder(transcript.text()),
				context.attempt());
			return decided.outcome().accepted() ? decided : settleWithKeywords(decided, fallback, transcript, context);
		} catch (UnderstandingUnavailableException e) {
			log.info("decision by keywords reason={}", e.reason());
		} catch (RuntimeException e) {
			log.warn("decision by keywords reason=ERROR type={}", e.getClass().getSimpleName());
		}
		return fallback.assess(transcript.text(), context.attempt());
	}

	/**
	 * Prism left the answer open. The keyword reading may settle it, but only with an accepted outcome
	 * (STOP, CLEAR or a named problem): it already returns NEEDS_TAP for anything ambiguous, negated
	 * unclearly or trying to instruct the system, so the walker is still asked whenever both are unsure.
	 */
	private static Assessment settleWithKeywords(Assessment undecided, KeywordFallback fallback, Transcript transcript,
			QuestionContext context) {
		Assessment byKeywords = fallback.assess(transcript.text(), context.attempt());
		if (!byKeywords.outcome().accepted()) {
			return undecided;
		}
		log.info("decision by keywords reason=PRISM_UNSURE outcome={}", byKeywords.outcome());
		return byKeywords;
	}
}
