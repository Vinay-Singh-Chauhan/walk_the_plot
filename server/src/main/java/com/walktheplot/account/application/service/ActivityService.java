package com.walktheplot.account.application.service;

import com.walktheplot.account.application.port.in.ManageAccount;
import com.walktheplot.account.application.port.in.ManageActivity;
import com.walktheplot.account.application.port.out.ActivityRepository;
import com.walktheplot.account.application.port.out.UploadAllowance;
import com.walktheplot.account.domain.AccountId;
import com.walktheplot.account.domain.ActivitySummary;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.DeviceId;
import com.walktheplot.account.domain.WalkDay;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class ActivityService implements ManageActivity {

    private static final int MAX_DAYS_PER_UPLOAD = 100;
    private static final int MAX_RANGE_DAYS = 366;
    private static final int MAX_CASES = 200;

    private final ManageAccount accounts;
    private final ActivityRepository activity;
    private final UploadAllowance allowance;
    private final Clock clock;

    public ActivityService(ManageAccount accounts, ActivityRepository activity, UploadAllowance allowance,
                           ObjectProvider<Clock> clock) {
        this.accounts = accounts;
        this.activity = activity;
        this.allowance = allowance;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Override
    public List<WalkDay> saveDays(String rawToken, DeviceId device, List<WalkDay> days) {
        AccountId account = uploader(rawToken);
        Set<LocalDate> dates = days.stream().map(WalkDay::date).collect(Collectors.toSet());
        if (days.isEmpty() || days.size() > MAX_DAYS_PER_UPLOAD || dates.size() != days.size()) {
            throw new IllegalArgumentException("1 to 100 days, each date once");
        }
        // Somewhere on Earth it is already tomorrow, but never later than that.
        LocalDate tomorrow = LocalDate.ofInstant(clock.instant(), ZoneOffset.UTC).plusDays(1);
        if (dates.stream().anyMatch(date -> date.isAfter(tomorrow))) {
            throw new IllegalArgumentException("a day has not happened yet");
        }
        activity.saveDays(account, device, days);
        LocalDate first = dates.stream().min(LocalDate::compareTo).orElseThrow();
        LocalDate last = dates.stream().max(LocalDate::compareTo).orElseThrow();
        return activity.days(account, first, last).stream().filter(day -> dates.contains(day.date())).toList();
    }

    @Override
    public List<WalkDay> days(String rawToken, LocalDate from, LocalDate to) {
        AccountId account = accounts.get(rawToken).id();
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > MAX_RANGE_DAYS) {
            throw new IllegalArgumentException("from must be at most 366 days before to");
        }
        return activity.days(account, from, to);
    }

    @Override
    public ActivitySummary summary(String rawToken, LocalDate today) {
        return ActivitySummary.of(activity.allDays(accounts.get(rawToken).id()), today);
    }

    @Override
    public Set<CaseId> solvedCases(String rawToken) {
        return activity.solvedCases(accounts.get(rawToken).id());
    }

    @Override
    public Set<CaseId> addSolvedCases(String rawToken, Set<CaseId> cases) {
        AccountId account = uploader(rawToken);
        Set<CaseId> all = new HashSet<>(activity.solvedCases(account));
        all.addAll(cases);
        if (all.size() > MAX_CASES) {
            throw new IllegalArgumentException("too many cases");
        }
        activity.addSolvedCases(account, cases);
        return activity.solvedCases(account);
    }

    private AccountId uploader(String rawToken) {
        AccountId account = accounts.get(rawToken).id();
        allowance.spendOne(account);
        return account;
    }
}
