package com.walktheplot.account.domain;

import java.util.Objects;
import java.util.UUID;

/** Random ID the app makes for itself, so each device's counts stay apart. Not a hardware ID. */
public record DeviceId(UUID value) {

    public DeviceId {
        Objects.requireNonNull(value, "value");
    }
}
