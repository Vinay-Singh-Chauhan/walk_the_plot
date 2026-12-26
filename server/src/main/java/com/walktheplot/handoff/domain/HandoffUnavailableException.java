package com.walktheplot.handoff.domain;

/** The code is unknown, used, revoked or expired. Callers answer 404 for all four alike. */
public class HandoffUnavailableException extends RuntimeException {
    public HandoffUnavailableException() {
        super("handoff code is not usable");
    }
}
