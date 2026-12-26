package com.walktheplot.walk.application;

import com.walktheplot.handoff.application.port.in.VerifyHandoffToken;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.out.WalkRepository;
import com.walktheplot.walk.domain.Walk;
import java.util.Optional;

/**
 * Steps, clues and draft reports of a walk. Readable with the walk's own token, or with a read-only
 * handoff token for that walk (P1). Nothing that changes the walk accepts a handoff token.
 */
public final class GetWalkSummary {
    private final WalkAccess access;
    private final WalkRepository walks;
    private final VerifyHandoffToken handoffs;
    private final WalkSummary.Builder summaries;

    public GetWalkSummary(WalkAccess access, WalkRepository walks, VerifyHandoffToken handoffs,
                          WalkSummary.Builder summaries) {
        this.access = access;
        this.walks = walks;
        this.handoffs = handoffs;
        this.summaries = summaries;
    }

    public WalkSummary handle(WalkId walkId, String rawToken) {
        Optional<Walk> walk = access.find(walkId, rawToken);
        if (walk.isEmpty() && walkId != null && rawToken != null && !rawToken.isEmpty()
                && handoffs.grantsRead(walkId, rawToken)) {
            walk = walks.find(walkId);
        }
        return summaries.build(walk.orElseThrow(WalkAccess.WalkAccessDeniedException::new));
    }
}
