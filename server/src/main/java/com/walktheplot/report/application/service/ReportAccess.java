package com.walktheplot.report.application.service;

import com.walktheplot.report.application.ReportAccessDeniedException;
import com.walktheplot.report.application.ReportNotFoundException;
import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.StreetReport;
import com.walktheplot.shared.domain.ReportId;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import java.time.ZoneId;
import org.springframework.stereotype.Component;

/** Loads a report and checks that the caller's walk token owns it. */
@Component
class ReportAccess {

    /** Dates on complaints and the map are Indian dates. */
    static final ZoneId ZONE = ZoneId.of("Asia/Kolkata");

    private final ReportRepository reports;
    private final VerifyWalkToken walkTokens;

    ReportAccess(ReportRepository reports, VerifyWalkToken walkTokens) {
        this.reports = reports;
        this.walkTokens = walkTokens;
    }

    StreetReport loadOwned(ReportId id, String rawWalkToken) {
        StreetReport report = reports.find(id).orElseThrow(ReportNotFoundException::new);
        boolean owned = rawWalkToken != null && !rawWalkToken.isBlank()
            && report.walkId().filter(report::ownedBy).map(walk -> walkTokens.owns(walk, rawWalkToken)).orElse(false);
        if (!owned) {
            throw new ReportAccessDeniedException();
        }
        return report;
    }
}
