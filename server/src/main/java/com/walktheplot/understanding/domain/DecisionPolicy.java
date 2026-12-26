package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.understanding.domain.ProblemProbabilities.Overall;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

/**
 * Our rules for turning classifier probabilities into a verdict (PRD "Decision order"):
 * <ol>
 *   <li>stop at the accept line or higher: STOP;</li>
 *   <li>accept every problem at the accept line or higher, in the order the walker named them; the
 *       first one named picks the clue;</li>
 *   <li>none accepted but one at the ask line or higher: NEEDS_TAP;</li>
 *   <li>clear at the accept line or higher: CLEAR;</li>
 *   <li>otherwise UNCLEAR, and NEEDS_TAP from the second attempt on.</li>
 * </ol>
 * A problem the walker never named in words needs the higher {@code unnamedAccept} line: on the
 * labelled answers Prism gave "bada gadda hai" a garbage score of 0.79, and we must not invent reports.
 * Thresholds come from configuration (wtp.decision.accept, ask and unnamed-accept).
 */
public record DecisionPolicy(double accept, double ask, double unnamedAccept) {

	public DecisionPolicy {
		if (!(ask > 0 && ask < accept && accept <= unnamedAccept && unnamedAccept <= 1)) {
			throw new IllegalArgumentException("thresholds need 0 < ask < accept <= unnamed accept <= 1");
		}
	}

	public DecisionPolicy(double accept, double ask) {
		this(accept, ask, Math.max(accept, 0.9));
	}

	public static DecisionPolicy defaults() {
		return new DecisionPolicy(0.75, 0.45, 0.9);
	}

	/**
	 * @param mentionOrder problems in the order the transcript names them; problems not in it go last
	 *                     and need the unnamed accept line
	 * @param attempt      1 for the first answer to this question, 2 for the retry
	 */
	public Assessment decide(ProblemProbabilities probabilities, List<ProblemType> mentionOrder, int attempt) {
		Objects.requireNonNull(probabilities, "probabilities");
		List<ProblemType> order = mentionOrder == null ? List.of() : mentionOrder;

		if (probabilities.overall(Overall.STOP).atLeast(accept)) {
			return new Assessment(Outcome.STOP, List.of(), null);
		}

		List<Finding> accepted = new ArrayList<>();
		boolean doubtful = false;
		for (ProblemType type : ProblemType.values()) {
			Confidence confidence = probabilities.problem(type);
			double line = order.contains(type) ? accept : unnamedAccept;
			if (confidence.atLeast(line)) {
				accepted.add(new Finding(type, confidence));
			} else if (confidence.atLeast(ask)) {
				doubtful = true;
			}
		}
		if (!accepted.isEmpty()) {
			accepted.sort(Comparator.comparingInt(finding -> rank(order, finding.type())));
			return new Assessment(Outcome.PROBLEM, accepted, ClueKey.of(accepted.getFirst().type()));
		}
		if (doubtful) {
			return Assessment.needsTap();
		}
		if (probabilities.overall(Overall.CLEAR).atLeast(accept)) {
			return new Assessment(Outcome.CLEAR, List.of(), ClueKey.CLEAR);
		}
		return attempt >= 2 ? Assessment.needsTap() : new Assessment(Outcome.UNCLEAR, List.of(), null);
	}

	private static int rank(List<ProblemType> order, ProblemType type) {
		int index = order.indexOf(type);
		return index < 0 ? order.size() + type.ordinal() : index;
	}
}
