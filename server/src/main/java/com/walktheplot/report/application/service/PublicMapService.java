package com.walktheplot.report.application.service;

import com.walktheplot.report.application.port.in.ListPublicReports;
import com.walktheplot.report.application.port.out.ReportRepository;
import com.walktheplot.report.domain.BoundingBox;
import com.walktheplot.report.domain.PublicReport;
import com.walktheplot.report.domain.StreetReport;
import java.util.List;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The public map. FEATURE_MAP_PUBLISH=false empties it at once without a deploy of new code. */
@Service
public class PublicMapService implements ListPublicReports {

    private final ReportRepository reports;
    private final boolean publishing;

    public PublicMapService(ReportRepository reports,
                            @Value("${wtp.features.map-publish:${FEATURE_MAP_PUBLISH:true}}") boolean publishing) {
        this.reports = reports;
        this.publishing = publishing;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PublicReport> within(BoundingBox box) {
        Objects.requireNonNull(box, "bbox");
        if (!publishing) {
            return List.of();
        }
        // The query already filters; the domain check makes a wrong query unable to leak a draft or demo.
        return reports.publicWithin(box, MAX_REPORTS).stream()
            .filter(StreetReport::isPublic)
            .filter(report -> box.contains(report.point()))
            .limit(MAX_REPORTS)
            .map(report -> report.toPublic(ReportAccess.ZONE))
            .toList();
    }
}
