package com.walktheplot.handoff.domain;

import com.walktheplot.shared.domain.WalkId;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * A private, one-use link from the walker's phone to another device (X6). Valid 24 hours, works
 * once, and can be revoked. Redeeming it issues a read-only token that ends with the code's
 * lifetime or on revocation.
 */
public final class Handoff {

    public static final Duration VALIDITY = Duration.ofHours(24);

    private final UUID id;
    private final WalkId walkId;
    private final byte[] codeHash;
    private final Instant createdAt;
    private final Instant expiresAt;
    private Instant redeemedAt;
    private Instant revokedAt;
    private byte[] readTokenHash;

    private Handoff(UUID id, WalkId walkId, byte[] codeHash, Instant createdAt, Instant expiresAt, Instant redeemedAt,
                    Instant revokedAt, byte[] readTokenHash) {
        this.id = Objects.requireNonNull(id, "id");
        this.walkId = Objects.requireNonNull(walkId, "walkId");
        this.codeHash = Objects.requireNonNull(codeHash, "codeHash").clone();
        this.createdAt = Objects.requireNonNull(createdAt, "createdAt");
        this.expiresAt = Objects.requireNonNull(expiresAt, "expiresAt");
        this.redeemedAt = redeemedAt;
        this.revokedAt = revokedAt;
        this.readTokenHash = readTokenHash == null ? null : readTokenHash.clone();
    }

    public static Handoff create(UUID id, WalkId walkId, byte[] codeHash, Instant now) {
        return new Handoff(id, walkId, codeHash, now, now.plus(VALIDITY), null, null, null);
    }

    public static Handoff restore(UUID id, WalkId walkId, byte[] codeHash, Instant createdAt, Instant expiresAt,
                                  Instant redeemedAt, Instant revokedAt, byte[] readTokenHash) {
        return new Handoff(id, walkId, codeHash, createdAt, expiresAt, redeemedAt, revokedAt, readTokenHash);
    }

    public boolean usable(Instant now) {
        return redeemedAt == null && revokedAt == null && now.isBefore(expiresAt);
    }

    public void redeem(Instant now, byte[] newReadTokenHash) {
        if (!usable(now)) {
            throw new HandoffUnavailableException();
        }
        redeemedAt = now;
        readTokenHash = Objects.requireNonNull(newReadTokenHash, "readTokenHash").clone();
    }

    public void revoke(Instant now) {
        if (revokedAt == null) {
            revokedAt = now;
        }
    }

    public boolean grantsRead(Instant now, byte[] tokenHash) {
        return tokenHash != null && readTokenHash != null && revokedAt == null && now.isBefore(expiresAt)
            && MessageDigest.isEqual(readTokenHash, tokenHash);
    }

    public UUID id() {
        return id;
    }

    public WalkId walkId() {
        return walkId;
    }

    public byte[] codeHash() {
        return codeHash.clone();
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant expiresAt() {
        return expiresAt;
    }

    public Optional<Instant> redeemedAt() {
        return Optional.ofNullable(redeemedAt);
    }

    public Optional<Instant> revokedAt() {
        return Optional.ofNullable(revokedAt);
    }

    public Optional<byte[]> readTokenHash() {
        return Optional.ofNullable(readTokenHash).map(byte[]::clone);
    }

    @Override
    public String toString() {
        return "Handoff[" + id + ", walk " + walkId + "]";
    }
}
