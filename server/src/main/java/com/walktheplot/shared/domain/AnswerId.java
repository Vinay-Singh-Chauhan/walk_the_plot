package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.UUID;

public record AnswerId(UUID value) {
    public AnswerId {
        Objects.requireNonNull(value, "AnswerId");
    }

    public static AnswerId random() {
        return new AnswerId(UUID.randomUUID());
    }

    public static AnswerId parse(String text) {
        return new AnswerId(UUID.fromString(text));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
