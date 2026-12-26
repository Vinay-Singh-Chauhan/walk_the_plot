package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Walk;

/** The walk module's answer to "does this token own this walk?" for the report and handoff modules. */
public final class WalkTokenVerifier implements VerifyWalkToken {
    private final WalkAccess access;
    private final WalkRepository walks;

    public WalkTokenVerifier(WalkAccess access, WalkRepository walks) {
        this.access = access;
        this.walks = walks;
    }

    @Override
    public boolean owns(WalkId walkId, String rawToken) {
        return access.find(walkId, rawToken).isPresent();
    }

    @Override
    public boolean isDemo(WalkId walkId) {
        return walkId != null && walks.find(walkId).map(Walk::demo).orElse(false);
    }

    @Override
    public boolean isFinished(WalkId walkId) {
        return walkId != null && walks.find(walkId).map(Walk::finished).orElse(false);
    }
}
