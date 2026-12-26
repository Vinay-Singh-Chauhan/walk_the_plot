package com.walktheplot.report.domain;

/** A StreetReport rule was broken. The message is safe to log: it never holds location, note or token. */
public class ReportRuleException extends RuntimeException {

    public enum Reason {
        /** The report is DELETED or FIXED and can no longer be edited. */
        NOT_EDITABLE,
        /** Confirmation needs a location; the walker places the pin first. */
        LOCATION_REQUIRED,
        /** A complaint needs a CONFIRMED or FIXED report. */
        NOT_CONFIRMED,
        /** The caller sent an old version: someone changed the report in the meantime. */
        STALE_VERSION,
        /** Only CONFIRMED or FIXED, non-demo reports with a location can be shown publicly. */
        NOT_PUBLIC,
        /** A status change that the lifecycle does not allow. */
        INVALID_TRANSITION
    }

    private final Reason reason;

    public ReportRuleException(Reason reason, String safeMessage) {
        super(safeMessage);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
