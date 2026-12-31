package com.walktheplot.account.domain;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Streak, totals and personal bests. The rules are those of app/src/activity: change both together. */
public record ActivitySummary(Optional<WalkDay> today, int currentStreak, Totals totals, Totals week,
                              Optional<BestDay> bestDay, int longestWalkSeconds, int bestStreak) {

    public record Totals(long steps, long activeSeconds, long walks, long casesSolved, int walkDays) {

        private static Totals of(List<WalkDay> days) {
            return new Totals(days.stream().mapToLong(WalkDay::steps).sum(),
                days.stream().mapToLong(WalkDay::activeSeconds).sum(),
                days.stream().mapToLong(WalkDay::walks).sum(),
                days.stream().mapToLong(WalkDay::casesSolved).sum(),
                (int) days.stream().filter(WalkDay::countsForStreak).count());
        }
    }

    public record BestDay(LocalDate date, long steps) {
    }

    /** @param days one entry per date, in any order
     *  @param today the date on the walker's phone */
    public static ActivitySummary of(List<WalkDay> days, LocalDate today) {
        List<WalkDay> sorted = days.stream().sorted(Comparator.comparing(WalkDay::date)).toList();
        Map<LocalDate, WalkDay> byDate = sorted.stream().collect(Collectors.toMap(WalkDay::date, Function.identity()));
        LocalDate monday = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        List<WalkDay> week = sorted.stream()
            .filter(day -> !day.date().isBefore(monday) && day.date().isBefore(monday.plusDays(7))).toList();
        return new ActivitySummary(Optional.ofNullable(byDate.get(today)), currentStreak(byDate, today),
            Totals.of(sorted), Totals.of(week), bestDay(sorted),
            sorted.stream().mapToInt(WalkDay::longestWalkSeconds).max().orElse(0), bestStreak(sorted));
    }

    /** Until midnight, a day not yet walked doesn't break the streak. */
    private static int currentStreak(Map<LocalDate, WalkDay> byDate, LocalDate today) {
        LocalDate cursor = counts(byDate.get(today)) ? today : today.minusDays(1);
        int streak = 0;
        while (counts(byDate.get(cursor))) {
            streak++;
            cursor = cursor.minusDays(1);
        }
        return streak;
    }

    private static boolean counts(WalkDay day) {
        return day != null && day.countsForStreak();
    }

    private static int bestStreak(List<WalkDay> sorted) {
        int best = 0;
        int run = 0;
        LocalDate previous = null;
        for (WalkDay day : sorted) {
            if (!day.countsForStreak()) {
                continue;
            }
            run = previous != null && previous.plusDays(1).equals(day.date()) ? run + 1 : 1;
            best = Math.max(best, run);
            previous = day.date();
        }
        return best;
    }

    private static Optional<BestDay> bestDay(List<WalkDay> sorted) {
        BestDay best = null;
        for (WalkDay day : sorted) {
            if (day.steps() > (best == null ? 0 : best.steps())) {
                best = new BestDay(day.date(), day.steps());
            }
        }
        return Optional.ofNullable(best);
    }
}
