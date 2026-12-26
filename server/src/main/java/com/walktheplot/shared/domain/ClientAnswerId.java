package com.walktheplot.shared.domain;

import java.util.Objects;
import java.util.UUID;

public record ClientAnswerId(UUID value) {
    public ClientAnswerId {
        Objects.requireNonNull(value, "ClientAnswerId");
    }

    public static ClientAnswerId random() {
        return new ClientAnswerId(UUID.randomUUID());
    }

    public static ClientAnswerId parse(String text) {
        return new ClientAnswerId(UUID.fromString(text));
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
