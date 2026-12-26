package com.walktheplot.handoff.application.port.in;

import com.walktheplot.shared.domain.WalkId;
import java.time.Instant;

/** POST /walks/{id}/handoff: a one-use code, valid 24 hours, for the walker's own walk. */
public interface CreateHandoff {

    Created create(WalkId walkId, String rawWalkToken);

    /** @param code shown once; put it in the QR link fragment, never in a log */
    record Created(String code, Instant expiresAt) {
        @Override
        public String toString() {
            return "Created[code redacted, expiresAt=" + expiresAt + "]";
        }
    }
}
