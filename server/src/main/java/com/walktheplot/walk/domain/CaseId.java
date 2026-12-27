package com.walktheplot.walk.domain;

import java.util.Objects;
import java.util.regex.Pattern;

/** Names one story, whatever its language, for example ulti-ghadi. */
public record CaseId(String value) {
    private static final Pattern VALID = Pattern.compile("^[a-z0-9][a-z0-9-]{0,59}$");

    public CaseId {
        Objects.requireNonNull(value, "case");
        if (!VALID.matcher(value).matches()) {
            throw new IllegalArgumentException("invalid case ID");
        }
    }

    @Override
    public String toString() {
        return value;
    }
}
