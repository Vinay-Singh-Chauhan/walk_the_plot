package com.walktheplot.account.domain;

import java.time.LocalDate;
import java.util.Objects;

/** What was walked on one calendar day of the phone. No location or route, ever. */
public record WalkDay(LocalDate date, long steps, int activeSeconds, int walks, int casesSolved,
                      int longestWalkSeconds) {

    public static final int DAY_SECONDS = 24 * 60 * 60;
    /** A day counts towards the streak from ten active minutes. */
    static final int WALK_DAY_SECONDS = 10 * 60;
    private static final int MAX_STEPS = 4 * DAY_SECONDS;
    private static final int MAX_COUNT = 1000;

    public WalkDay {
        Objects.requireNonNull(date, "date");
        within(steps, Long.MAX_VALUE);
        within(activeSeconds, DAY_SECONDS);
        within(walks, Integer.MAX_VALUE);
        within(casesSolved, Integer.MAX_VALUE);
        within(longestWalkSeconds, DAY_SECONDS);
    }

    /** One device's own counts, refused when no person could have walked them. */
    public static WalkDay fromDevice(LocalDate date, int steps, int activeSeconds, int walks, int casesSolved,
                                     int longestWalkSeconds) {
        within(steps, MAX_STEPS);
        within(walks, MAX_COUNT);
        within(casesSolved, MAX_COUNT);
        return new WalkDay(date, steps, activeSeconds, walks, casesSolved, longestWalkSeconds);
    }

    public boolean countsForStreak() {
        return activeSeconds >= WALK_DAY_SECONDS;
    }

    private static void within(long value, long max) {
        if (value < 0 || value > max) {
            throw new IllegalArgumentException("a count is outside its limits");
        }
    }
}
