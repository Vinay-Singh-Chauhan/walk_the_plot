package com.walktheplot.account.application.port.out;

import com.walktheplot.account.domain.AccountId;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.DeviceId;
import com.walktheplot.account.domain.WalkDay;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

public interface ActivityRepository {

    /** All days or none. A saved count only grows, so repeats and late uploads change nothing. */
    void saveDays(AccountId account, DeviceId device, List<WalkDay> days);

    /** Counts of all devices added up, one entry per date, oldest first. */
    List<WalkDay> days(AccountId account, LocalDate from, LocalDate to);

    List<WalkDay> allDays(AccountId account);

    /** In alphabetical order. */
    Set<CaseId> solvedCases(AccountId account);

    void addSolvedCases(AccountId account, Set<CaseId> cases);
}
