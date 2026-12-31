package com.walktheplot.account.domain;

import java.util.regex.Pattern;

/** ID of a story case, for example ulti-ghadi. */
public record CaseId(String value) {

    private static final Pattern SHAPE = Pattern.compile("[a-z0-9][a-z0-9-]{0,59}");

    public CaseId {
        if (value == null || !SHAPE.matcher(value).matches()) {
            throw new IllegalArgumentException("not a case ID");
        }
    }
}
