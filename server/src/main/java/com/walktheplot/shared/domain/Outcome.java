package com.walktheplot.shared.domain;

/** Result of one answer. PROBLEM, CLEAR and STOP are accepted; UNCLEAR and NEEDS_TAP leave the question open. */
public enum Outcome {
    PROBLEM, CLEAR, UNCLEAR, NEEDS_TAP, STOP;

    public boolean accepted() {
        return this == PROBLEM || this == CLEAR || this == STOP;
    }
}
