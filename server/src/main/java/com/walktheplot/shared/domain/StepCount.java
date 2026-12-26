package com.walktheplot.shared.domain;

public record StepCount(int value) {
    public StepCount {
        if (value < 0) {
            throw new IllegalArgumentException("steps must be zero or more");
        }
    }
}
