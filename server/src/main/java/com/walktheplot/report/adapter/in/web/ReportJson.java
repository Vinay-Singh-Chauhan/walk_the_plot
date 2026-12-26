package com.walktheplot.report.adapter.in.web;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.walktheplot.report.application.port.in.ListWalkReports.ReportView;
import com.walktheplot.report.domain.PublicReport;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportStatus;
import java.util.List;

/** Response bodies, shaped exactly as contracts/openapi.yaml. */
final class ReportJson {

    private ReportJson() {
    }

    /** components.schemas.Report: the walker's own view, sent only with a valid walk token. */
    record Report(String id, ProblemType type, Double lat, Double lng, Float accuracyM, String note,
                  ReportStatus status, @JsonProperty("isDemo") boolean isDemo, String createdAt, long version) {

        static Report of(ReportView view) {
            GeoPoint point = view.point();
            return new Report(view.id().toString(), view.type(),
                point == null ? null : point.lat(), point == null ? null : point.lng(),
                point == null ? null : point.accuracyM(), view.note(), view.status(), view.demo(),
                view.createdAt().toString(), view.version());
        }
    }

    /** components.schemas.Complaint */
    record Complaint(String text, String language) {
    }

    /** components.schemas.PublicReport: no route, name, token, walk, note or exact time. */
    record Public(String id, ProblemType type, double lat, double lng, ReportStatus status, String reportedDate,
                  String label) {

        static Public of(PublicReport report) {
            return new Public(report.id().toString(), report.type(), report.lat(), report.lng(), report.status(),
                report.reportedDate().toString(), PublicReport.LABEL);
        }
    }

    /** components.schemas.PublicReportList */
    record PublicList(List<Public> reports) {
    }
}
