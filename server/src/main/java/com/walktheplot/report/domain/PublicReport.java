package com.walktheplot.report.domain;

import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import java.time.LocalDate;

/**
 * What the public map may show about a report: no walk, token, answer, note, accuracy or exact
 * time. Only StreetReport.toPublic() makes one, so a non-public report can never become one.
 */
public record PublicReport(ReportId id, ProblemType type, double lat, double lng, ReportStatus status,
                           LocalDate reportedDate) {

    /** The map's fixed wording: a single walker's report is never called verified. */
    public static final String LABEL = "reported by a walker";
}
