package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.regex.Pattern;

/**
 * A BCP 47 language tag such as hi-IN or ta-IN. The set a deployment supports comes from
 * configuration and content packs, never from code, so new languages need no code change.
 */
public record Language(String tag) {
    private static final Pattern VALID = Pattern.compile("^[a-z]{2,3}-[A-Z]{2}$");

    public Language {
        Objects.requireNonNull(tag, "language");
        if (!VALID.matcher(tag).matches()) {
            throw new IllegalArgumentException("invalid language tag");
        }
    }

    @Override
    public String toString() {
        return tag;
    }
}
