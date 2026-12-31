package com.walktheplot.account.domain;

import java.time.Instant;
import java.util.Optional;

public record Account(AccountId id, Optional<Height> height, Instant createdAt) {
}
