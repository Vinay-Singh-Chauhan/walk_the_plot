package com.walktheplot.shared.domain;

import java.util.Objects;

/** One street problem found in an answer. */
public record Finding(ProblemType type, Confidence confidence) {
    public Finding {
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(confidence, "confidence");
    }
}
