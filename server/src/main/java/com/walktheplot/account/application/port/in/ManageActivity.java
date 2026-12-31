package com.walktheplot.account.application.port.in;

import com.walktheplot.account.domain.ActivitySummary;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.DeviceId;
import com.walktheplot.account.domain.WalkDay;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;

/** Daily records and solved cases of the signed-in walker, added up across their devices. */
public interface ManageActivity {

    /** Saves one device's own counts. Returns the same dates, across all devices, oldest first. */
    List<WalkDay> saveDays(String rawToken, DeviceId device, List<WalkDay> days);

    List<WalkDay> days(String rawToken, LocalDate from, LocalDate to);

    ActivitySummary summary(String rawToken, LocalDate today);

    Set<CaseId> solvedCases(String rawToken);

    /** Returns every solved case, old and new. */
    Set<CaseId> addSolvedCases(String rawToken, Set<CaseId> cases);
}
