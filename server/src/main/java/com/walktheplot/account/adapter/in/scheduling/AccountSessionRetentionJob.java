package com.walktheplot.account.adapter.in.scheduling;

import com.walktheplot.account.application.port.out.AccountRepository;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/** Expired sessions open nothing; delete them. The account itself stays until its owner deletes it. */
@Configuration(proxyBeanMethods = false)
@EnableScheduling
public class AccountSessionRetentionJob {

    private final AccountRepository accounts;
    private final Clock clock;

    public AccountSessionRetentionJob(AccountRepository accounts, ObjectProvider<Clock> clock) {
        this.accounts = accounts;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Scheduled(initialDelayString = "PT25M", fixedDelayString = "PT6H")
    public void deleteExpired() {
        accounts.deleteSessionsExpiredBefore(clock.instant());
    }
}
