package com.walktheplot.report.domain;

import com.walktheplot.shared.domain.ReportId;

/** The walker confirmed a report; a non-demo one now appears on the public map. */
public record ReportConfirmed(ReportId reportId, boolean demo) {
}
