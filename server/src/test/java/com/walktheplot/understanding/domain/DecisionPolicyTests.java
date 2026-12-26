package com.walktheplot.understanding.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.domain.ProblemProbabilities.Overall;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class DecisionPolicyTests {

	private final DecisionPolicy policy = DecisionPolicy.defaults();

	private static ProblemProbabilities probabilities(double pothole, double garbage, double streetlight,
													  double problem, double clear, double unclear, double stop) {
		Map<ProblemType, Confidence> problems = new EnumMap<>(ProblemType.class);
		problems.put(ProblemType.POTHOLE, new Confidence(pothole));
		problems.put(ProblemType.GARBAGE, new Confidence(garbage));
		problems.put(ProblemType.STREETLIGHT, new Confidence(streetlight));
		Map<Overall, Confidence> overall = new EnumMap<>(Overall.class);
		overall.put(Overall.PROBLEM, new Confidence(problem));
		overall.put(Overall.CLEAR, new Confidence(clear));
		overall.put(Overall.UNCLEAR, new Confidence(unclear));
		overall.put(Overall.STOP, new Confidence(stop));
		return new ProblemProbabilities(problems, overall);
	}

	@Test
	void stopWinsOverEverythingElse() {
		Assessment result = policy.decide(probabilities(0.95, 0, 0, 0.1, 0, 0, 0.8), List.of(ProblemType.POTHOLE), 1);

		assertThat(result.outcome()).isEqualTo(Outcome.STOP);
		assertThat(result.findings()).isEmpty();
		assertThat(result.clueKey()).isNull();
	}

	@Test
	void stopJustBelowTheLineDoesNotStop() {
		assertThat(policy.decide(probabilities(0, 0, 0, 0, 0, 0, 0.74), List.of(), 1).outcome())
			.isEqualTo(Outcome.UNCLEAR);
	}

	@Test
	void acceptsTwoProblemsInTheOrderTheWalkerNamedThem() {
		// "light band hai, aur bada gadda bhi": streetlight named first
		Assessment result = policy.decide(probabilities(0.93, 0.1, 0.88, 0.9, 0, 0, 0),
			List.of(ProblemType.STREETLIGHT, ProblemType.POTHOLE), 1);

		assertThat(result.outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(result.findings()).extracting(Finding::type)
			.containsExactly(ProblemType.STREETLIGHT, ProblemType.POTHOLE);
		assertThat(result.findings().getFirst().confidence().value()).isEqualTo(0.88);
		assertThat(result.clueKey()).isEqualTo(ClueKey.STREETLIGHT);
	}

	@Test
	void unnamedAcceptedProblemsGoLastInTheirUsualOrder() {
		Assessment result = policy.decide(probabilities(0.9, 0.9, 0.9, 0.9, 0, 0, 0),
			List.of(ProblemType.STREETLIGHT), 1);

		assertThat(result.findings()).extracting(Finding::type)
			.containsExactly(ProblemType.STREETLIGHT, ProblemType.POTHOLE, ProblemType.GARBAGE);
	}

	@Test
	void nullMentionOrderFallsBackToTheUsualOrder() {
		Assessment result = policy.decide(probabilities(0, 0.95, 0.9, 0.9, 0, 0, 0), null, 1);

		assertThat(result.clueKey()).isEqualTo(ClueKey.GARBAGE);
	}

	@Test
	void aProblemTheWalkerNeverNamedNeedsTheHigherLine() {
		// Prism on "bada gadda hai": pothole 0.93, garbage 0.79
		Assessment result = policy.decide(probabilities(0.93, 0.79, 0.05, 0.96, 0, 0, 0), List.of(ProblemType.POTHOLE), 1);
		assertThat(result.findings()).extracting(Finding::type).containsExactly(ProblemType.POTHOLE);

		assertThat(policy.decide(probabilities(0, 0.79, 0, 0.9, 0, 0, 0), List.of(), 1).outcome()).isEqualTo(Outcome.NEEDS_TAP);
		assertThat(policy.decide(probabilities(0, 0.79, 0, 0.9, 0, 0, 0), List.of(ProblemType.GARBAGE), 1).outcome())
			.isEqualTo(Outcome.PROBLEM);
		assertThat(policy.decide(probabilities(0, 0.9, 0, 0.9, 0, 0, 0), List.of(), 1).outcome()).isEqualTo(Outcome.PROBLEM);
	}

	@Test
	void acceptsTheCertainProblemAndLeavesTheDoubtfulOneForReview() {
		Assessment result = policy.decide(probabilities(0.9, 0.6, 0, 0.9, 0, 0, 0), List.of(), 1);

		assertThat(result.outcome()).isEqualTo(Outcome.PROBLEM);
		assertThat(result.findings()).extracting(Finding::type).containsExactly(ProblemType.POTHOLE);
	}

	@Test
	void aDoubtfulProblemAloneAsksForATap() {
		assertThat(policy.decide(probabilities(0.5, 0, 0, 0.6, 0.9, 0, 0), List.of(), 1).outcome())
			.isEqualTo(Outcome.NEEDS_TAP);
	}

	@ParameterizedTest
	@CsvSource({"0.75, PROBLEM", "0.7499, NEEDS_TAP", "0.45, NEEDS_TAP", "0.4499, UNCLEAR"})
	void thresholdsAreInclusive(double pothole, Outcome expected) {
		assertThat(policy.decide(probabilities(pothole, 0, 0, 0, 0, 0, 0), List.of(ProblemType.POTHOLE), 1).outcome())
			.isEqualTo(expected);
	}

	@Test
	void clearNeedsTheAcceptLine() {
		Assessment clear = policy.decide(probabilities(0.1, 0.1, 0.1, 0, 0.8, 0.1, 0), List.of(), 1);
		assertThat(clear.outcome()).isEqualTo(Outcome.CLEAR);
		assertThat(clear.clueKey()).isEqualTo(ClueKey.CLEAR);

		assertThat(policy.decide(probabilities(0.1, 0.1, 0.1, 0, 0.7, 0.3, 0), List.of(), 1).outcome())
			.isEqualTo(Outcome.UNCLEAR);
	}

	@Test
	void theSecondUnclearAnswerAsksForATap() {
		ProblemProbabilities unclear = probabilities(0, 0, 0, 0, 0, 0.9, 0);

		assertThat(policy.decide(unclear, List.of(), 1).outcome()).isEqualTo(Outcome.UNCLEAR);
		assertThat(policy.decide(unclear, List.of(), 2).outcome()).isEqualTo(Outcome.NEEDS_TAP);
		assertThat(policy.decide(unclear, List.of(), 3).outcome()).isEqualTo(Outcome.NEEDS_TAP);
	}

	@Test
	void missingProbabilitiesCountAsZero() {
		ProblemProbabilities empty = new ProblemProbabilities(Map.of(), Map.of());

		assertThat(policy.decide(empty, List.of(), 1).outcome()).isEqualTo(Outcome.UNCLEAR);
	}

	@Test
	void thresholdsComeFromConfigurationAndMustMakeSense() {
		DecisionPolicy strict = new DecisionPolicy(0.9, 0.5);
		assertThat(strict.decide(probabilities(0.85, 0, 0, 0, 0, 0, 0), List.of(), 1).outcome()).isEqualTo(Outcome.NEEDS_TAP);

		assertThatThrownBy(() -> new DecisionPolicy(0.5, 0.5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new DecisionPolicy(0.5, 0.6)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new DecisionPolicy(1.1, 0.5)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new DecisionPolicy(0.75, 0)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new DecisionPolicy(0.75, 0.45, 0.7)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new DecisionPolicy(0.75, 0.45, 1.1)).isInstanceOf(IllegalArgumentException.class);
		assertThat(new DecisionPolicy(0.95, 0.5).unnamedAccept()).isEqualTo(0.95);
		assertThat(new DecisionPolicy(0.75, 0.45)).isEqualTo(DecisionPolicy.defaults());
		assertThatThrownBy(() -> policy.decide(null, List.of(), 1)).isInstanceOf(NullPointerException.class);
	}
}
