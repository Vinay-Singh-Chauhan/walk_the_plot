package com.walktheplot.handoff.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.WalkId;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class HandoffDomainTests {

    private static final Instant NOW = Instant.parse("2026-12-26T18:00:00Z");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final WalkId WALK = WalkId.random();

    private static Handoff handoff(HandoffCode code) {
        return Handoff.create(UUID.randomUUID(), WALK, code.hash(), NOW);
    }

    @Test
    void a_code_has_at_least_64_random_bits_and_is_never_repeated() {
        var seen = new HashSet<String>();
        for (int i = 0; i < 2_000; i++) {
            var code = HandoffCode.generate(RANDOM);
            assertThat(code.display()).matches("^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$");
            assertThat(seen.add(code.display())).isTrue();
        }
        assertThat(HandoffCode.BITS).isGreaterThanOrEqualTo(64);
    }

    @Test
    void a_typed_code_is_forgiving_about_case_dashes_spaces_and_lookalike_letters() {
        var code = HandoffCode.generate(RANDOM);
        String typed = code.display().toLowerCase().replace("-", " ").replace('0', 'o').replace('1', 'l');

        assertThat(HandoffCode.parse(typed)).contains(code);
        assertThat(HandoffCode.parse(typed).orElseThrow().hash()).isEqualTo(code.hash());
    }

    @Test
    void a_malformed_code_is_no_code() {
        assertThat(HandoffCode.parse(null)).isEmpty();
        assertThat(HandoffCode.parse("short")).isEmpty();
        assertThat(HandoffCode.parse("UUUU-UUUU-UUUU-UUUU")).isEmpty();
        assertThat(HandoffCode.parse("A".repeat(200))).isEmpty();
    }

    @Test
    void the_code_is_stored_only_as_a_hash() {
        var code = HandoffCode.generate(RANDOM);

        assertThat(code.hash()).hasSize(32);
        assertThat(code.toString()).doesNotContain(code.display());
        assertThat(handoff(code).toString()).doesNotContain(code.display());
    }

    @Test
    void it_is_valid_for_24_hours() {
        var handoff = handoff(HandoffCode.generate(RANDOM));

        assertThat(handoff.expiresAt()).isEqualTo(NOW.plus(Duration.ofHours(24)));
        assertThat(handoff.usable(NOW.plus(Duration.ofHours(23)))).isTrue();
        assertThat(handoff.usable(NOW.plus(Duration.ofHours(24)))).isFalse();
    }

    @Test
    void it_works_once() {
        var handoff = handoff(HandoffCode.generate(RANDOM));
        var token = ReadToken.generate(RANDOM);

        handoff.redeem(NOW.plusSeconds(60), token.hash());

        assertThat(handoff.usable(NOW.plusSeconds(61))).isFalse();
        assertThatThrownBy(() -> handoff.redeem(NOW.plusSeconds(62), ReadToken.generate(RANDOM).hash()))
            .isInstanceOf(HandoffUnavailableException.class);
    }

    @Test
    void an_expired_code_cannot_be_redeemed() {
        var handoff = handoff(HandoffCode.generate(RANDOM));

        assertThatThrownBy(() -> handoff.redeem(NOW.plus(Duration.ofHours(25)), ReadToken.generate(RANDOM).hash()))
            .isInstanceOf(HandoffUnavailableException.class);
    }

    @Test
    void a_revoked_code_cannot_be_redeemed_and_its_token_stops_working() {
        var handoff = handoff(HandoffCode.generate(RANDOM));
        var token = ReadToken.generate(RANDOM);
        handoff.redeem(NOW, token.hash());
        assertThat(handoff.grantsRead(NOW.plusSeconds(1), token.hash())).isTrue();

        handoff.revoke(NOW.plusSeconds(2));

        assertThat(handoff.grantsRead(NOW.plusSeconds(3), token.hash())).isFalse();
        var other = handoff(HandoffCode.generate(RANDOM));
        other.revoke(NOW);
        assertThatThrownBy(() -> other.redeem(NOW, token.hash())).isInstanceOf(HandoffUnavailableException.class);
    }

    @Test
    void the_read_token_works_only_until_the_code_expires_and_only_with_the_right_token() {
        var handoff = handoff(HandoffCode.generate(RANDOM));
        var token = ReadToken.generate(RANDOM);
        handoff.redeem(NOW, token.hash());

        assertThat(handoff.grantsRead(NOW.plus(Duration.ofHours(23)), token.hash())).isTrue();
        assertThat(handoff.grantsRead(NOW.plus(Duration.ofHours(24)), token.hash())).isFalse();
        assertThat(handoff.grantsRead(NOW, ReadToken.generate(RANDOM).hash())).isFalse();
        assertThat(handoff.grantsRead(NOW, null)).isFalse();
    }

    @Test
    void a_read_token_is_long_and_random() {
        var token = ReadToken.generate(RANDOM);

        assertThat(token.value()).hasSizeGreaterThanOrEqualTo(43).matches("^[A-Za-z0-9_-]+$");
        assertThat(ReadToken.hashOf(token.value())).isEqualTo(token.hash());
        assertThat(token.toString()).doesNotContain(token.value());
    }
}
