package com.walktheplot.report.adapter.in.scheduling;

import com.walktheplot.report.application.port.out.ReportRepository;
import java.time.Clock;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Drafts the walker never confirmed are deleted 24 hours after they were made, or as soon as their
 * walk is erased. Deleted reports already lost location and note when they were deleted.
 */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class ReportRetentionJob {

    private static final Logger log = LoggerFactory.getLogger(ReportRetentionJob.class);
    static final Duration DRAFT_LIFETIME = Duration.ofHours(24);

    private final ReportRepository reports;
    private final Clock clock;

    public ReportRetentionJob(ReportRepository reports, ObjectProvider<Clock> clock) {
        this.reports = reports;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Scheduled(initialDelayString = "PT10M", fixedDelayString = "PT1H")
    public void deleteAbandonedDrafts() {
        int deleted = reports.deleteAbandonedDrafts(clock.instant().minus(DRAFT_LIFETIME));
        if (deleted > 0) {
            log.info("deleted {} unconfirmed drafts", deleted);
        }
    }
}
