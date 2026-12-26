package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.UUID;

public record ReportId(UUID value) {
    public ReportId {
        Objects.requireNonNull(value, "ReportId");
    }

    public static ReportId random() {
        return new ReportId(UUID.randomUUID());
    }

    public static ReportId parse(String text) {
        return new ReportId(UUID.fromString(text));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
