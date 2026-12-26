package com.walktheplot.handoff.application.port.out;

import com.walktheplot.handoff.domain.Handoff;
import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;
import java.util.Optional;

public interface HandoffRepository {

    void insert(Handoff handoff);

    Optional<Handoff> findByCodeHash(byte[] codeHash);

    Optional<Handoff> findByReadTokenHash(byte[] tokenHash);

    /** Saves a redemption only if nobody redeemed or revoked it meanwhile. False when someone did. */
    boolean saveRedemption(Handoff handoff);

    int revokeAll(WalkId walkId, Instant now);

    /** Codes of this walk that are still usable now. */
    int countUsable(WalkId walkId, Instant now);

    int deleteExpiredBefore(Instant cutoff);
}
