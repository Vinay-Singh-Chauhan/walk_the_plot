package com.walktheplot.handoff.domain;

import java.security.SecureRandom;
import java.util.Objects;
import java.util.Optional;

/**
 * A one-use handoff code: 16 Crockford base32 characters (80 random bits), shown as
 * XXXX-XXXX-XXXX-XXXX. Only its SHA-256 hash is stored. Never log it.
 */
public final class HandoffCode {

    public static final int LENGTH = 16;
    public static final int BITS = LENGTH * 5;
    private static final String ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

    private final String value;

    private HandoffCode(String value) {
        this.value = value;
    }

    public static HandoffCode generate(SecureRandom random) {
        var chars = new char[LENGTH];
        for (int i = 0; i < LENGTH; i++) {
            chars[i] = ALPHABET.charAt(random.nextInt(ALPHABET.length()));
        }
        return new HandoffCode(new String(chars));
    }

    /** Reads a typed or scanned code: case, dashes and spaces are ignored; O reads as 0, I and L as 1. */
    public static Optional<HandoffCode> parse(String text) {
        if (text == null || text.length() > 40) {
            return Optional.empty();
        }
        var out = new StringBuilder(LENGTH);
        for (char c : text.toUpperCase(java.util.Locale.ROOT).toCharArray()) {
            if (c == '-' || c == ' ') {
                continue;
            }
            char mapped = switch (c) {
                case 'O' -> '0';
                case 'I', 'L' -> '1';
                default -> c;
            };
            if (ALPHABET.indexOf(mapped) < 0) {
                return Optional.empty();
            }
            out.append(mapped);
        }
        return out.length() == LENGTH ? Optional.of(new HandoffCode(out.toString())) : Optional.empty();
    }

    public String display() {
        return value.substring(0, 4) + "-" + value.substring(4, 8) + "-" + value.substring(8, 12) + "-"
            + value.substring(12);
    }

    public byte[] hash() {
        return Sha256.of(value);
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof HandoffCode other && value.equals(other.value);
    }

    @Override
    public int hashCode() {
        return Objects.hash(value);
    }

    @Override
    public String toString() {
        return "HandoffCode[redacted]";
    }
}
