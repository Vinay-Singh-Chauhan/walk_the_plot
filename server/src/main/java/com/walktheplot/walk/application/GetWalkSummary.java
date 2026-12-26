package com.walktheplot.walk.application;

import com.walktheplot.shared.domain.WalkId;

/** Steps, clues and draft reports of a walk, for its owner only. */
public final class GetWalkSummary {
    private final WalkAccess access;
    private final WalkSummary.Builder summaries;

    public GetWalkSummary(WalkAccess access, WalkSummary.Builder summaries) {
        this.access = access;
        this.summaries = summaries;
    }

    public WalkSummary handle(WalkId walkId, String rawToken) {
        return summaries.build(access.load(walkId, rawToken));
    }
}
