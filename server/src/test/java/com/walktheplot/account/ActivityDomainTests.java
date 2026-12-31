package com.walktheplot.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatIllegalArgumentException;

import com.walktheplot.account.domain.ActivitySummary;
import com.walktheplot.account.domain.ActivitySummary.BestDay;
import com.walktheplot.account.domain.ActivitySummary.Totals;
import com.walktheplot.account.domain.CaseId;
import com.walktheplot.account.domain.WalkDay;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

/** The same rules as app/src/activity (streak.ts and records.ts). */
class ActivityDomainTests {

    /** A Thursday. */
    private static final LocalDate TODAY = LocalDate.of(2026, 12, 31);

    private static WalkDay day(int daysAgo, int activeSeconds) {
        return new WalkDay(TODAY.minusDays(daysAgo), activeSeconds * 2L, activeSeconds, 1, 0, activeSeconds);
    }

    private static ActivitySummary summary(WalkDay... days) {
        return ActivitySummary.of(List.of(days), TODAY);
    }

    @Test
    void nothing_recorded_is_all_zero() {
        ActivitySummary empty = summary();

        assertThat(empty.today()).isEmpty();
        assertThat(empty.currentStreak()).isZero();
        assertThat(empty.totals()).isEqualTo(new Totals(0, 0, 0, 0, 0));
        assertThat(empty.bestDay()).isEmpty();
        assertThat(empty.bestStreak()).isZero();
    }

    @Test
    void ten_active_minutes_make_a_walk_day() {
        assertThat(summary(day(0, 600)).currentStreak()).isEqualTo(1);
        assertThat(summary(day(0, 599)).currentStreak()).isZero();
    }

    @Test
    void a_streak_ends_today_or_yesterday() {
        assertThat(summary(day(2, 600), day(1, 600), day(0, 600)).currentStreak()).isEqualTo(3);
        assertThat(summary(day(2, 600), day(1, 600)).currentStreak()).isEqualTo(2);
        assertThat(summary(day(2, 600), day(1, 600), day(0, 100)).currentStreak()).isEqualTo(2);
        assertThat(summary(day(3, 600), day(2, 600)).currentStreak()).isZero();
    }

    @Test
    void a_missed_day_breaks_it_but_the_best_streak_stays() {
        ActivitySummary summary = summary(day(6, 600), day(5, 600), day(4, 600), day(3, 599), day(1, 600), day(0, 600));

        assertThat(summary.currentStreak()).isEqualTo(2);
        assertThat(summary.bestStreak()).isEqualTo(3);
    }

    @Test
    void a_streak_runs_through_a_leap_day_and_new_year() {
        LocalDate march = LocalDate.of(2028, 3, 1);
        var days = Stream.of(march.minusDays(2), march.minusDays(1), march)
            .map(date -> new WalkDay(date, 1, 600, 1, 0, 600)).toList();

        assertThat(days.get(1).date()).isEqualTo(LocalDate.of(2028, 2, 29));
        assertThat(ActivitySummary.of(days, march).currentStreak()).isEqualTo(3);
        assertThat(summary(day(0, 600)).currentStreak()).isEqualTo(1);
        assertThat(ActivitySummary.of(List.of(day(0, 600)), TODAY.plusDays(1)).currentStreak()).isEqualTo(1);
    }

    @Test
    void totals_cover_every_day_and_the_week_runs_monday_to_sunday() {
        // 28 December 2026 is the Monday of this week.
        ActivitySummary summary = summary(day(4, 700), day(3, 600), day(0, 100));

        assertThat(summary.totals()).isEqualTo(new Totals(2800, 1400, 3, 0, 2));
        assertThat(summary.week()).isEqualTo(new Totals(1400, 700, 2, 0, 1));
        assertThat(summary.today()).contains(day(0, 100));
    }

    @Test
    void personal_bests_keep_the_first_of_two_equal_days() {
        ActivitySummary summary = summary(day(5, 900), day(3, 900), day(1, 300));

        assertThat(summary.bestDay()).isEqualTo(Optional.of(new BestDay(TODAY.minusDays(5), 1800)));
        assertThat(summary.longestWalkSeconds()).isEqualTo(900);
    }

    @Test
    void a_day_with_minutes_but_no_steps_is_not_the_best_day() {
        assertThat(summary(new WalkDay(TODAY, 0, 600, 1, 0, 600)).bestDay()).isEmpty();
    }

    @Test
    void one_device_cannot_report_an_impossible_day() {
        assertThat(WalkDay.fromDevice(TODAY, 345_600, 86_400, 1000, 1000, 86_400).steps()).isEqualTo(345_600);
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, 345_601, 1, 1, 0, 1));
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, 1, 86_401, 1, 0, 1));
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, 1, 1, 1001, 0, 1));
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, 1, 1, 1, 1001, 1));
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, 1, 1, 1, 0, 86_401));
        assertThatIllegalArgumentException().isThrownBy(() -> WalkDay.fromDevice(TODAY, -1, 1, 1, 0, 1));
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "-a", "Ulti-Ghadi", "a b", "a\n", "../x"})
    void a_case_id_has_the_shape_the_packs_use(String text) {
        assertThatIllegalArgumentException().isThrownBy(() -> new CaseId(text));
    }

    @Test
    void a_long_case_id_is_refused() {
        assertThat(new CaseId("a".repeat(60)).value()).hasSize(60);
        assertThatIllegalArgumentException().isThrownBy(() -> new CaseId("a".repeat(61)));
    }
}
