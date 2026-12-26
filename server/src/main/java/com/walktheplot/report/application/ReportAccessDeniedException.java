package com.walktheplot.report.application;

/** The X-Walk-Token is missing, wrong, expired, or belongs to another walk. */
public class ReportAccessDeniedException extends RuntimeException {
    public ReportAccessDeniedException() {
        super("walk token does not own this report");
    }
}
