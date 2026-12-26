package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Walk;
import java.time.Clock;
import java.util.Optional;

/**
 * Loads a walk only for the holder of its token. An unknown walk, a wrong token and an expired token all
 * look the same to the caller, so a walk ID alone reveals nothing.
 */
public final class WalkAccess {
    private final WalkRepository walks;
    private final Clock clock;

    public WalkAccess(WalkRepository walks, Clock clock) {
        this.walks = walks;
        this.clock = clock;
    }

    public Walk load(WalkId walkId, String rawToken) {
        return find(walkId, rawToken).orElseThrow(WalkAccessDeniedException::new);
    }

    public Optional<Walk> find(WalkId walkId, String rawToken) {
        if (walkId == null || rawToken == null || rawToken.isEmpty()) {
            return Optional.empty();
        }
        return walks.find(walkId)
            .filter(walk -> walk.tokenMatches(rawToken))
            .filter(walk -> !walk.tokenExpired(clock.instant()));
    }

    /** Missing, wrong or expired walk token, or no such walk. */
    public static final class WalkAccessDeniedException extends RuntimeException {
        public WalkAccessDeniedException() {
            super("walk token rejected");
        }
    }
}
