package com.walktheplot.report.application.service;

import com.walktheplot.report.application.port.in.ListWalkReports.ReportView;
import com.walktheplot.report.domain.StreetReport;

final class ReportViews {

    private ReportViews() {
    }

    static ReportView of(StreetReport report) {
        return new ReportView(report.id(), report.type(), report.point(), report.note(), report.status(),
            report.demo(), report.createdAt(), report.version());
    }
}
