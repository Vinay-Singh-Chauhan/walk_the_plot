package com.walktheplot.report.application.service;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.shared.domain.Finding;
import com.walktheplot.shared.domain.GeoPoint;
import com.walktheplot.shared.domain.ProblemType;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.shared.domain.WalkId;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Drafts from accepted answers, and the walk's reports for its summary. Joins the walk module's
 * transaction, so the answer and its drafts commit together.
 */
@Service
public class DraftReportService implements CreateDraftReports, ListWalkReports {

    private final ReportRepository reports;
    private final Clock clock;

    public DraftReportService(ReportRepository reports, ObjectProvider<Clock> clock) {
        this.reports = reports;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Override
    @Transactional
    public Map<ProblemType, ReportId> createDrafts(WalkId walkId, AnswerId answerId, boolean demo,
                                                   List<Finding> findings, GeoPoint point) {
        Objects.requireNonNull(walkId, "walkId");
        Objects.requireNonNull(answerId, "answerId");
        if (findings == null || findings.isEmpty()) {
            return Map.of();
        }
        Set<ProblemType> types = new LinkedHashSet<>();
        findings.forEach(finding -> types.add(finding.type()));
        Instant now = clock.instant().truncatedTo(ChronoUnit.MICROS);
        for (ProblemType type : types) {
            reports.insertDraftIfAbsent(StreetReport.draft(ReportId.random(), walkId, answerId, demo, type, point, now));
        }
        Map<ProblemType, ReportId> stored = reports.idsForAnswer(answerId);
        Map<ProblemType, ReportId> result = new LinkedHashMap<>();
        for (ProblemType type : types) {
            result.put(type, Objects.requireNonNull(stored.get(type), "draft was not stored"));
        }
        return result;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ReportView> forWalk(WalkId walkId) {
        return reports.forWalk(walkId).stream().map(ReportViews::of).toList();
    }
}
