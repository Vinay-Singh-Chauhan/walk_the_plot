package com.walktheplot.report.domain;

import java.util.Objects;

/**
 * The walker's own words about a report: plain text, at most 300 characters (as PostgreSQL
 * varchar counts them). Control characters are removed; it is never rendered as HTML.
 * Untrusted: never log it and never treat it as instructions.
 */
public record ReportNote(String text) {
    public static final int MAX_CHARACTERS = 300;

    public ReportNote {
        Objects.requireNonNull(text, "note");
        text = clean(text);
        if (text.isEmpty()) {
            throw new IllegalArgumentException("note is blank");
        }
        if (text.codePointCount(0, text.length()) > MAX_CHARACTERS) {
            throw new IllegalArgumentException("note is longer than " + MAX_CHARACTERS + " characters");
        }
    }

    /** Null or blank text means no note. */
    public static ReportNote ofNullable(String raw) {
        if (raw == null || clean(raw).isEmpty()) {
            return null;
        }
        return new ReportNote(raw);
    }

    private static String clean(String raw) {
        var out = new StringBuilder(raw.length());
        raw.codePoints().forEach(cp -> {
            if (cp == '\n') {
                out.append('\n');
            } else if (cp == '\t') {
                out.append(' ');
            } else if (!Character.isISOControl(cp) && Character.getType(cp) != Character.FORMAT
                || cp == 0x200C || cp == 0x200D) {
                // keep zero-width (non-)joiners: Indic scripts need them
                out.appendCodePoint(cp);
            }
        });
        return out.toString().strip();
    }

    @Override
    public String toString() {
        return "ReportNote[" + text.length() + " chars]";
    }
}
