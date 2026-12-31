package com.walktheplot.account.adapter.out.persistence;

import com.walktheplot.account.application.port.out.ActivityRepository;
import com.walktheplot.account.domain.AccountId;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.DeviceId;
import com.walktheplot.account.domain.WalkDay;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/** The account_day and account_case tables (V7__account_activity.sql). */
@Repository
public class JdbcActivityRepository implements ActivityRepository {

    private static final String MERGED = """
        SELECT date, sum(steps) AS steps, least(sum(active_seconds), 86400) AS active_seconds, sum(walks) AS walks,
               sum(cases_solved) AS cases_solved, max(longest_walk_seconds) AS longest_walk_seconds
        FROM account_day WHERE account_id = :account %s GROUP BY date ORDER BY date""";

    private final JdbcClient jdbc;

    public JdbcActivityRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void saveDays(AccountId account, DeviceId device, List<WalkDay> days) {
        // Always in date order, so two uploads at once cannot lock each other out.
        for (WalkDay day : days.stream().sorted(Comparator.comparing(WalkDay::date)).toList()) {
            jdbc.sql("""
                    INSERT INTO account_day AS old (account_id, device_id, date, steps, active_seconds, walks,
                                                    cases_solved, longest_walk_seconds)
                    VALUES (:account, :device, :date, :steps, :seconds, :walks, :cases, :longest)
                    ON CONFLICT (account_id, device_id, date) DO UPDATE SET
                      steps = greatest(old.steps, EXCLUDED.steps),
                      active_seconds = greatest(old.active_seconds, EXCLUDED.active_seconds),
                      walks = greatest(old.walks, EXCLUDED.walks),
                      cases_solved = greatest(old.cases_solved, EXCLUDED.cases_solved),
                      longest_walk_seconds = greatest(old.longest_walk_seconds, EXCLUDED.longest_walk_seconds)""")
                .param("account", account.value())
                .param("device", device.value())
                .param("date", day.date())
                .param("steps", day.steps())
                .param("seconds", day.activeSeconds())
                .param("walks", day.walks())
                .param("cases", day.casesSolved())
                .param("longest", day.longestWalkSeconds())
                .update();
        }
    }

    @Override
    public List<WalkDay> days(AccountId account, LocalDate from, LocalDate to) {
        return jdbc.sql(MERGED.formatted("AND date BETWEEN :from AND :to"))
            .param("account", account.value()).param("from", from).param("to", to)
            .query(JdbcActivityRepository::day).list();
    }

    @Override
    public List<WalkDay> allDays(AccountId account) {
        return jdbc.sql(MERGED.formatted("")).param("account", account.value())
            .query(JdbcActivityRepository::day).list();
    }

    @Override
    public Set<CaseId> solvedCases(AccountId account) {
        return new LinkedHashSet<>(jdbc.sql("SELECT case_id FROM account_case WHERE account_id = :account ORDER BY case_id")
            .param("account", account.value())
            .query((row, index) -> new CaseId(row.getString("case_id"))).list());
    }

    @Override
    @Transactional
    public void addSolvedCases(AccountId account, Set<CaseId> cases) {
        for (CaseId id : cases.stream().sorted(Comparator.comparing(CaseId::value)).toList()) {
            jdbc.sql("INSERT INTO account_case (account_id, case_id) VALUES (:account, :case) ON CONFLICT DO NOTHING")
                .param("account", account.value()).param("case", id.value()).update();
        }
    }

    private static WalkDay day(ResultSet row, int index) throws SQLException {
        return new WalkDay(row.getObject("date", LocalDate.class), row.getLong("steps"), row.getInt("active_seconds"),
            row.getInt("walks"), row.getInt("cases_solved"), row.getInt("longest_walk_seconds"));
    }
}
