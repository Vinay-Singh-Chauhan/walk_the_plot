package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.Confidence;
import com.walktheplot.shared.domain.ProblemType;
import java.util.EnumMap;
import java.util.Map;
import java.util.Objects;

/**
 * What the classifier returned: a yes-probability per problem, plus the overall choice
 * probabilities (problem, clear, unclear, stop). Our DecisionPolicy turns this into an Assessment.
 */
public record ProblemProbabilities(Map<ProblemType, Confidence> problems, Map<Overall, Confidence> overall) {
    public enum Overall { PROBLEM, CLEAR, UNCLEAR, STOP }

    public ProblemProbabilities {
        Objects.requireNonNull(problems, "problems");
        Objects.requireNonNull(overall, "overall");
        problems = problems.isEmpty() ? Map.of() : Map.copyOf(new EnumMap<>(problems));
        overall = overall.isEmpty() ? Map.of() : Map.copyOf(new EnumMap<>(overall));
    }

    public Confidence problem(ProblemType type) {
        return problems.getOrDefault(type, new Confidence(0));
    }

    public Confidence overall(Overall choice) {
        return overall.getOrDefault(choice, new Confidence(0));
    }
}
