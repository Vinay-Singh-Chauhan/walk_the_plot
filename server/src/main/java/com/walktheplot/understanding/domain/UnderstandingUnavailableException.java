package com.walktheplot.understanding.domain;

/** A Sarvam call failed, was rejected or ran out of time. Callers turn this into NEEDS_TAP, never an HTTP error. */
public class UnderstandingUnavailableException extends RuntimeException {
    public enum Reason { TIMEOUT, RATE_LIMITED, REJECTED, UNAVAILABLE, BUDGET_EXHAUSTED, CIRCUIT_OPEN }

    private final Reason reason;

    public UnderstandingUnavailableException(Reason reason, String safeMessage) {
        super(safeMessage);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
