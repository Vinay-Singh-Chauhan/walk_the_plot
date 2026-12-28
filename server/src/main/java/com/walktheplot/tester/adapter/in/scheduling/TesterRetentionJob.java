package com.walktheplot.tester.adapter.in.scheduling;

import com.walktheplot.tester.application.port.out.TesterRepository;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** The privacy policy promises that tester emails are deleted after 90 days. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class TesterRetentionJob {

    static final Duration KEEP = Duration.ofDays(90);

    private final TesterRepository testers;
    private final Clock clock;

    public TesterRetentionJob(TesterRepository testers, ObjectProvider<Clock> clock) {
        this.testers = testers;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Scheduled(initialDelayString = "PT20M", fixedDelayString = "PT6H")
    public void deleteOld() {
        testers.deleteCreatedBefore(clock.instant().minus(KEEP));
    }
}
