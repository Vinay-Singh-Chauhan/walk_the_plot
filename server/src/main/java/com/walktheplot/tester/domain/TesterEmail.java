package com.walktheplot.tester.domain;

import java.util.Locale;
import java.util.regex.Pattern;

/** The Google account email of a tester, trimmed and in lower case so one person has one row. */
public record TesterEmail(String value) {

    /** Letters, digits and the marks real addresses use. Nothing that could break a CSV line or a page. */
    private static final Pattern SHAPE = Pattern.compile(
        "[a-z0-9_+-]+(\\.[a-z0-9_+-]+)*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z]{2,24}");
    private static final int MAX_LENGTH = 254;

    public TesterEmail {
        if (value == null || value.length() > MAX_LENGTH + 20) {
            throw new IllegalArgumentException("not an email address");
        }
        value = value.strip().toLowerCase(Locale.ROOT);
        // A leading + or - would be read as a formula when the list is opened in a spreadsheet.
        if (value.length() > MAX_LENGTH || value.startsWith("+") || value.startsWith("-")
            || !SHAPE.matcher(value).matches()) {
            throw new IllegalArgumentException("not an email address");
        }
    }

    /** Never shows the address, so it cannot reach a log by accident. */
    @Override
    public String toString() {
        return "TesterEmail[redacted]";
    }
}
