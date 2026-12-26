package com.walktheplot.shared.domain;

/** A probability from 0 to 1. */
public record Confidence(double value) implements Comparable<Confidence> {
    public Confidence {
        if (Double.isNaN(value) || value < 0.0 || value > 1.0) {
            throw new IllegalArgumentException("confidence must be between 0 and 1");
        }
    }

    public boolean atLeast(double threshold) {
        return value >= threshold;
    }

    @Override
    public int compareTo(Confidence other) {
        return Double.compare(value, other.value);
    }
}
