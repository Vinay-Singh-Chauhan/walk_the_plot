package com.walktheplot.walk.adapter.in.schedule;

import com.walktheplot.walk.application.WalkDataRetention;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;

/** Runs the walk privacy clean-up on a timer (hourly by default). Logs counts only. */
public class WalkRetentionJob {
    private static final Logger log = LoggerFactory.getLogger(WalkRetentionJob.class);

    private final WalkDataRetention retention;

    public WalkRetentionJob(WalkDataRetention retention) {
        this.retention = retention;
    }

    @Scheduled(fixedDelayString = "${wtp.walk.cleanup-interval:PT1H}",
        initialDelayString = "${wtp.walk.cleanup-initial-delay:PT5M}")
    public void run() {
        try {
            WalkDataRetention.Result result = retention.run();
            log.info("walk retention: {} transcripts erased, {} unfinished walks deleted",
                result.transcriptsErased(), result.walksDeleted());
        } catch (RuntimeException e) {
            log.warn("walk retention failed: {}", e.getClass().getSimpleName());
        }
    }
}
