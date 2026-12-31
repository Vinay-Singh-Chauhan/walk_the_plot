package com.walktheplot.account.domain;

import java.util.Objects;
import java.util.UUID;

/** Our own ID for an account. It stays inside the server: no path or reply holds it. */
public record AccountId(UUID value) {

    public AccountId {
        Objects.requireNonNull(value, "value");
    }

    public static AccountId random() {
        return new AccountId(UUID.randomUUID());
    }
}
