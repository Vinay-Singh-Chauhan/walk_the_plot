package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.StepCount;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Walk;
import java.time.Clock;

/** Saves steps and active time once; repeating returns the same summary. */
public final class FinishWalk {
    private final WalkAccess access;
    private final WalkRepository walks;
    private final WalkSummary.Builder summaries;
    private final Clock clock;

    public FinishWalk(WalkAccess access, WalkRepository walks, WalkSummary.Builder summaries, Clock clock) {
        this.access = access;
        this.walks = walks;
        this.summaries = summaries;
        this.clock = clock;
    }

    public record Command(WalkId walkId, String rawToken, StepCount steps, int activeSeconds) {
    }

    public WalkSummary handle(Command command) {
        Walk walk = access.load(command.walkId(), command.rawToken());
        if (walk.finish(command.steps(), command.activeSeconds(), clock.instant())) {
            try {
                walks.update(walk);
            } catch (WalkRepository.StaleWalkException e) {
                // Another finish landed first; its numbers stand.
                walk = access.load(command.walkId(), command.rawToken());
            }
        }
        return summaries.build(walk);
    }
}
