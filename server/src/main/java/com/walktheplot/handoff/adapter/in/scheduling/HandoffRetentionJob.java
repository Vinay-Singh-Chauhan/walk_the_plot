package com.walktheplot.handoff.adapter.in.scheduling;

import com.walktheplot.handoff.application.port.out.HandoffRepository;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** Expired handoff rows are useless after a day; delete them. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class HandoffRetentionJob {

    private final HandoffRepository handoffs;
    private final Clock clock;

    public HandoffRetentionJob(HandoffRepository handoffs, ObjectProvider<Clock> clock) {
        this.handoffs = handoffs;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Scheduled(initialDelayString = "PT15M", fixedDelayString = "PT6H")
    public void deleteExpired() {
        handoffs.deleteExpiredBefore(clock.instant().minus(Duration.ofDays(1)));
    }
}
