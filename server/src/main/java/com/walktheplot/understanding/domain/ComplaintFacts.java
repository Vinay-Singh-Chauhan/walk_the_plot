package com.walktheplot.understanding.domain;

import com.walktheplot.shared.domain.ProblemType;
import java.time.LocalDate;
import java.util.Objects;

/** The only facts a complaint may contain. Built in code from a confirmed report. */
public record ComplaintFacts(ProblemType type, String place, LocalDate date, String note) {
    public ComplaintFacts {
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(date, "date");
        place = place == null ? "" : place;
        note = note == null ? "" : note;
    }
}
