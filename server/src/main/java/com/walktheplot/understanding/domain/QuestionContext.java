package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.BeatId;
import com.walktheplot.shared.domain.Language;
import java.util.Objects;

/** The question the walker is answering. attempt starts at 1; the second UNCLEAR becomes NEEDS_TAP. */
public record QuestionContext(BeatId beatId, String questionText, Language language, int attempt) {
    public QuestionContext {
        Objects.requireNonNull(beatId, "beat");
        Objects.requireNonNull(language, "language");
        questionText = questionText == null ? "" : questionText;
        if (attempt < 1) {
            throw new IllegalArgumentException("attempt starts at 1");
        }
    }
}
