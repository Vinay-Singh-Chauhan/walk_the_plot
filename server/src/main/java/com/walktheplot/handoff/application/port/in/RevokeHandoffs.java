package com.walktheplot.handoff.application.port.in;

import com.walktheplot.shared.domain.WalkId;

/** The walker turns off every handoff link of a walk; tokens already issued stop working too. */
public interface RevokeHandoffs {

    /** @return how many handoffs were revoked */
    int revokeAll(WalkId walkId, String rawWalkToken);
}
