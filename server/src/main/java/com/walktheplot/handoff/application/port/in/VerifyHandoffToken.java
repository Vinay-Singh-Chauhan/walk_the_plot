package com.walktheplot.handoff.application.port.in;

import com.walktheplot.shared.domain.WalkId;

/**
 * Checks a read-only token issued by a redeemed handoff. It grants READ access to one walk only
 * (summary, reports, complaint text), never edit, confirm or delete. False when the feature is off,
 * the token is unknown, belongs to another walk, was revoked or has expired.
 */
public interface VerifyHandoffToken {

    boolean grantsRead(WalkId walkId, String rawToken);
}
