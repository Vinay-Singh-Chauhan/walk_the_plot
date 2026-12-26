package com.walktheplot.walk.application;

import com.walktheplot.walk.application.port.out.WalkRepository;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;

/** Privacy clean-up: transcripts go after 7 days; walks that never finished go after 24 hours. */
public final class WalkDataRetention {
    static final Duration TRANSCRIPT_LIFETIME = Duration.ofDays(7);
    static final Duration UNFINISHED_WALK_LIFETIME = Duration.ofHours(24);

    private final WalkRepository walks;
    private final Clock clock;

    public WalkDataRetention(WalkRepository walks, Clock clock) {
        this.walks = walks;
        this.clock = clock;
    }

    public record Result(int transcriptsErased, int walksDeleted) {
    }

    public Result run() {
        Instant now = clock.instant();
        int transcripts = walks.forgetTranscriptsBefore(now.minus(TRANSCRIPT_LIFETIME));
        int deleted = walks.deleteUnfinishedStartedBefore(now.minus(UNFINISHED_WALK_LIFETIME));
        return new Result(transcripts, deleted);
    }
}
