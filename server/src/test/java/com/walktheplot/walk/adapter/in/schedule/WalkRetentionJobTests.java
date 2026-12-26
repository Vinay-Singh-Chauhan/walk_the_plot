package com.walktheplot.walk.adapter.in.schedule;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import com.walktheplot.walk.application.WalkDataRetention;
import com.walktheplot.walk.fakes.InMemoryWalkRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class WalkRetentionJobTests {

    @Test
    void runs_the_retention_and_never_throws() {
        AtomicInteger runs = new AtomicInteger();
        var repository = new InMemoryWalkRepository() {
            @Override
            public synchronized int forgetTranscriptsBefore(Instant cutoff) {
                if (runs.incrementAndGet() > 1) {
                    throw new IllegalStateException("database down");
                }
                return 0;
            }
        };
        var job = new WalkRetentionJob(new WalkDataRetention(repository, Clock.systemUTC()));

        job.run();
        assertThatCode(job::run).doesNotThrowAnyException();
        assertThat(runs).hasValue(2);
    }
}
