package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.UUID;

public record WalkId(UUID value) {
    public WalkId {
        Objects.requireNonNull(value, "walk id");
    }

    public static WalkId random() {
        return new WalkId(UUID.randomUUID());
    }

    public static WalkId parse(String text) {
        return new WalkId(UUID.fromString(text));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
