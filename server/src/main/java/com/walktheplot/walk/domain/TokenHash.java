package com.walktheplot.walk.domain;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Arrays;
import java.util.Objects;

/** SHA-256 of a walk token. The raw token is shown once; only this hash is stored. */
public final class TokenHash {
    private static final int LENGTH = 32;

    private final byte[] bytes;

    private TokenHash(byte[] bytes) {
        Objects.requireNonNull(bytes, "token hash");
        if (bytes.length != LENGTH) {
            throw new IllegalArgumentException("token hash must be 32 bytes");
        }
        this.bytes = bytes.clone();
    }

    public static TokenHash of(String rawToken) {
        Objects.requireNonNull(rawToken, "token");
        return new TokenHash(sha256(rawToken));
    }

    public static TokenHash fromBytes(byte[] bytes) {
        return new TokenHash(bytes);
    }

    /** Constant-time comparison; false for a missing token. */
    public boolean matches(String rawToken) {
        if (rawToken == null) {
            return false;
        }
        return MessageDigest.isEqual(bytes, sha256(rawToken));
    }

    public byte[] bytes() {
        return bytes.clone();
    }

    private static byte[] sha256(String text) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 is part of every Java runtime", e);
        }
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof TokenHash other && MessageDigest.isEqual(bytes, other.bytes);
    }

    @Override
    public int hashCode() {
        return Arrays.hashCode(bytes);
    }

    @Override
    public String toString() {
        return "TokenHash[redacted]";
    }
}
