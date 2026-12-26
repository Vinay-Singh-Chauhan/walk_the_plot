package com.walktheplot.handoff.application.service;

import com.walktheplot.handoff.application.HandoffExceptions;
import com.walktheplot.handoff.application.port.in.CreateHandoff;
import com.walktheplot.handoff.application.port.in.RedeemHandoff;
import com.walktheplot.handoff.application.port.in.RevokeHandoffs;
import com.walktheplot.handoff.application.port.in.VerifyHandoffToken;
import com.walktheplot.handoff.application.port.out.HandoffRepository;
import com.walktheplot.handoff.domain.Handoff;
import com.walktheplot.handoff.domain.HandoffCode;
import com.walktheplot.handoff.domain.HandoffUnavailableException;
import com.walktheplot.handoff.domain.ReadToken;
import com.walktheplot.shared.domain.WalkId;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Handoff links (X6, P1). Behind FEATURE_HANDOFF (default off): when off, every use case answers
 * as if handoffs did not exist, and no read token is accepted.
 */
@Service
public class HandoffService implements CreateHandoff, RedeemHandoff, RevokeHandoffs, VerifyHandoffToken {

    /** Enough for a few retries; stops one walk from minting codes without end. */
    static final int MAX_USABLE_PER_WALK = 5;

    private final HandoffRepository handoffs;
    private final VerifyWalkToken walkTokens;
    private final Clock clock;
    private final boolean enabled;
    private final SecureRandom random = new SecureRandom();

    public HandoffService(HandoffRepository handoffs, VerifyWalkToken walkTokens, ObjectProvider<Clock> clock,
                          @Value("${wtp.features.handoff:${FEATURE_HANDOFF:false}}") boolean enabled) {
        this.handoffs = handoffs;
        this.walkTokens = walkTokens;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
        this.enabled = enabled;
    }

    @Override
    @Transactional
    public Created create(WalkId walkId, String rawWalkToken) {
        requireEnabled();
        requireOwner(walkId, rawWalkToken);
        Instant now = now();
        if (handoffs.countUsable(walkId, now) >= MAX_USABLE_PER_WALK) {
            throw new HandoffExceptions.TooMany();
        }
        HandoffCode code = HandoffCode.generate(random);
        Handoff handoff = Handoff.create(UUID.randomUUID(), walkId, code.hash(), now);
        handoffs.insert(handoff);
        return new Created(code.display(), handoff.expiresAt());
    }

    @Override
    @Transactional
    public Redeemed redeem(String code) {
        requireEnabled();
        HandoffCode parsed = HandoffCode.parse(code).orElseThrow(HandoffExceptions.NotFound::new);
        Handoff handoff = handoffs.findByCodeHash(parsed.hash()).orElseThrow(HandoffExceptions.NotFound::new);
        ReadToken token = ReadToken.generate(random);
        try {
            handoff.redeem(now(), token.hash());
        } catch (HandoffUnavailableException e) {
            throw new HandoffExceptions.NotFound();
        }
        if (!handoffs.saveRedemption(handoff)) {
            throw new HandoffExceptions.NotFound();
        }
        return new Redeemed(handoff.walkId(), token.value());
    }

    @Override
    @Transactional
    public int revokeAll(WalkId walkId, String rawWalkToken) {
        requireEnabled();
        requireOwner(walkId, rawWalkToken);
        return handoffs.revokeAll(walkId, now());
    }

    @Override
    @Transactional(readOnly = true)
    public boolean grantsRead(WalkId walkId, String rawToken) {
        if (!enabled || walkId == null || rawToken == null || rawToken.isBlank() || rawToken.length() > 200) {
            return false;
        }
        byte[] hash = ReadToken.hashOf(rawToken);
        return handoffs.findByReadTokenHash(hash)
            .filter(handoff -> handoff.walkId().equals(walkId))
            .map(handoff -> handoff.grantsRead(now(), hash))
            .orElse(false);
    }

    private void requireEnabled() {
        if (!enabled) {
            throw new HandoffExceptions.Disabled();
        }
    }

    private void requireOwner(WalkId walkId, String rawWalkToken) {
        if (walkId == null || rawWalkToken == null || rawWalkToken.isBlank()
            || !walkTokens.owns(walkId, rawWalkToken)) {
            throw new HandoffExceptions.AccessDenied();
        }
    }

    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
