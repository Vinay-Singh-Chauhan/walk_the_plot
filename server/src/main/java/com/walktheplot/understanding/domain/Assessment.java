package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.ClueKey;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.Outcome;
import java.util.List;
import java.util.Objects;

/**
 * The evaluator's verdict on one answer. clueKey is set for PROBLEM (first problem mentioned) and
 * CLEAR, and null otherwise. findings is empty unless outcome is PROBLEM.
 */
public record Assessment(Outcome outcome, List<Finding> findings, ClueKey clueKey) {
    public Assessment {
        Objects.requireNonNull(outcome, "outcome");
        findings = List.copyOf(findings == null ? List.of() : findings);
        if (outcome == Outcome.PROBLEM && (findings.isEmpty() || clueKey == null)) {
            throw new IllegalArgumentException("PROBLEM needs findings and a clue");
        }
        if (outcome != Outcome.PROBLEM && !findings.isEmpty()) {
            throw new IllegalArgumentException("only PROBLEM has findings");
        }
    }

    public static Assessment needsTap() {
        return new Assessment(Outcome.NEEDS_TAP, List.of(), null);
    }
}
