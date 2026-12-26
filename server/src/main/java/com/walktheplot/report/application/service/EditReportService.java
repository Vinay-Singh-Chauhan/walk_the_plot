package com.walktheplot.report.application.service;

import com.walktheplot.report.application.port.in.EditReport;
import com.walktheplot.report.application.port.in.ListWalkReports.ReportView;
import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.ReportNote;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.ReportStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class EditReportService implements EditReport {

    private final ReportAccess access;
    private final ReportRepository reports;
    private final ApplicationEventPublisher events;

    public EditReportService(ReportAccess access, ReportRepository reports, ApplicationEventPublisher events) {
        this.access = access;
        this.reports = reports;
        this.events = events;
    }

    @Override
    @Transactional
    public ReportView edit(ReportId id, String rawWalkToken, Changes changes) {
        StreetReport report = access.loadOwned(id, rawWalkToken);
        report.expectVersion(changes.version());
        if (changes.status() == ReportStatus.DELETED) {
            report.delete();
        } else {
            if (changes.type() != null) {
                report.changeType(changes.type());
            }
            if (changes.lat() != null) {
                report.movePin(changes.lat(), changes.lng());
            }
            if (changes.noteGiven()) {
                report.changeNote(ReportNote.ofNullable(changes.note()));
            }
            if (changes.status() == ReportStatus.CONFIRMED) {
                report.confirm();
            }
        }
        StreetReport saved = reports.update(report);
        report.pullEvents().forEach(events::publishEvent);
        return ReportViews.of(saved);
    }
}
