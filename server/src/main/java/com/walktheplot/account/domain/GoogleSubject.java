package com.walktheplot.account.domain;

import java.util.regex.Pattern;

/** Google's permanent ID for a person ("sub"). The only thing about them we keep; never log it. */
public record GoogleSubject(String value) {

    private static final Pattern SHAPE = Pattern.compile("[A-Za-z0-9_.-]{1,255}");

    public GoogleSubject {
        if (value == null || !SHAPE.matcher(value).matches()) {
            throw new IllegalArgumentException("not a Google account ID");
        }
    }

    @Override
    public String toString() {
        return "GoogleSubject[redacted]";
    }
}
