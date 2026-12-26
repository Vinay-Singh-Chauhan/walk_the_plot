package com.walktheplot.report.application;

public class ReportNotFoundException extends RuntimeException {
    public ReportNotFoundException() {
        super("report not found");
    }
}
