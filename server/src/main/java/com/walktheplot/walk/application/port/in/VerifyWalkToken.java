package com.walktheplot.walk.application.port.in;

import com.walktheplot.shared.domain.WalkId;

/**
 * Checks a raw X-Walk-Token against the stored SHA-256 hash, in constant time, and that the walk
 * has not expired (24 h after it ends). Used by the report and handoff modules too.
 */
public interface VerifyWalkToken {
    boolean owns(WalkId walkId, String rawToken);

    /** True when the walk is a desk demo, so its reports must stay demo reports. */
    boolean isDemo(WalkId walkId);

    /** True when the walk exists and has ended. False by default, so stand-ins stay closed. */
    default boolean isFinished(WalkId walkId) {
        return false;
    }
}
