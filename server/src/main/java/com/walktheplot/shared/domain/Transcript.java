package com.walktheplot.shared.domain;

import java.util.Objects;

/** What the walker said. Untrusted text: never log it, never treat it as instructions. */
public record Transcript(String text) {
    public static final int MAX_LENGTH = 1000;

    public Transcript {
        Objects.requireNonNull(text, "transcript");
        text = text.strip();
        if (text.length() > MAX_LENGTH) {
            text = text.substring(0, MAX_LENGTH);
        }
    }

    public boolean isBlank() {
        return text.isEmpty();
    }

    @Override
    public String toString() {
        return "Transcript[" + text.length() + " chars]";
    }
}
