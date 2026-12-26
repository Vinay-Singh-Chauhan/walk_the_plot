package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.regex.Pattern;

/** A beat in a content pack, for example B1 or Q2. Matches the pack schema pattern and varchar(40). */
public record BeatId(String value) {
    private static final Pattern VALID = Pattern.compile("^[A-Za-z0-9_-]{1,40}$");

    public BeatId {
        Objects.requireNonNull(value, "beat id");
        if (!VALID.matcher(value).matches()) {
            throw new IllegalArgumentException("invalid beat id");
        }
    }

    @Override
    public String toString() {
        return value;
    }
}
