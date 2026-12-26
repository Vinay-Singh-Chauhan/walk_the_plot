package com.walktheplot.shared.domain;

/** Which recorded clue plays after an answer. Matches contracts/openapi.yaml ClueKey. */
public enum ClueKey {
    POTHOLE, GARBAGE, STREETLIGHT, CLEAR;

    public static ClueKey of(ProblemType type) {
        return ClueKey.valueOf(type.name());
    }
}
