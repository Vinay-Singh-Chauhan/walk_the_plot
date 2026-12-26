package com.walktheplot.handoff.application.port.in;

import com.walktheplot.shared.domain.WalkId;

/**
 * POST /handoffs/redeem: trades a one-use code for a read-only token limited to that walk. Unknown,
 * used, revoked and expired codes all fail the same way (404), so a guess learns nothing.
 */
public interface RedeemHandoff {

    Redeemed redeem(String code);

    record Redeemed(WalkId walkId, String token) {
        @Override
        public String toString() {
            return "Redeemed[" + walkId + ", token redacted]";
        }
    }
}
