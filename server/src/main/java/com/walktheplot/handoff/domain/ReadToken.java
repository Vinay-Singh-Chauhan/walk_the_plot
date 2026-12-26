package com.walktheplot.handoff.domain;

import java.security.SecureRandom;
import java.util.Base64;

/**
 * The read-only token a redeemed handoff gives the other device: 256 random bits, base64url.
 * Shown once; only its SHA-256 hash is stored. Never log it.
 */
public record ReadToken(String value, byte[] hash) {

    public static ReadToken generate(SecureRandom random) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        return new ReadToken(value, hashOf(value));
    }

    public static byte[] hashOf(String rawToken) {
        return Sha256.of(rawToken);
    }

    @Override
    public String toString() {
        return "ReadToken[redacted]";
    }
}
