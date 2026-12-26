package com.walktheplot.handoff.application.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.handoff.application.HandoffExceptions;
import com.walktheplot.handoff.application.port.out.HandoffRepository;
import com.walktheplot.handoff.domain.Handoff;
import com.walktheplot.report.fakes.FakeWalkTokens;
import com.walktheplot.shared.domain.WalkId;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;

/** Handoff use cases with an in-memory repository and a movable clock. */
class HandoffServiceTests {

    private static final WalkId WALK = WalkId.random();
    private static final WalkId OTHER = WalkId.random();
    private static final String TOKEN = "walk-token-" + "a".repeat(40);

    private final MovableClock clock = new MovableClock(Instant.parse("2026-12-26T18:00:00Z"));
    private final InMemoryHandoffs repository = new InMemoryHandoffs();
    private final FakeWalkTokens tokens = new FakeWalkTokens().register(WALK, TOKEN, false);
    private HandoffService service;

    @BeforeEach
    void setUp() {
        service = service(true);
    }

    private HandoffService service(boolean enabled) {
        var clocks = new StaticListableBeanFactory();
        clocks.addBean("clock", clock);
        return new HandoffService(repository, tokens, clocks.getBeanProvider(Clock.class), enabled);
    }

    @Test
    void the_walker_gets_a_code_valid_for_24_hours_and_only_its_hash_is_stored() {
        var created = service.create(WALK, TOKEN);

        assertThat(created.code()).hasSize(19);
        assertThat(created.expiresAt()).isEqualTo(clock.instant().plus(Duration.ofHours(24)));
        assertThat(repository.rows).hasSize(1);
        assertThat(new String(repository.rows.getFirst().codeHash(), java.nio.charset.StandardCharsets.ISO_8859_1))
            .doesNotContain(created.code().replace("-", ""));
    }

    @Test
    void only_the_walks_own_token_can_create_or_revoke() {
        assertThatThrownBy(() -> service.create(WALK, "wrong")).isInstanceOf(HandoffExceptions.AccessDenied.class);
        assertThatThrownBy(() -> service.create(WALK, null)).isInstanceOf(HandoffExceptions.AccessDenied.class);
        assertThatThrownBy(() -> service.create(OTHER, TOKEN)).isInstanceOf(HandoffExceptions.AccessDenied.class);
        assertThatThrownBy(() -> service.create(null, TOKEN)).isInstanceOf(HandoffExceptions.AccessDenied.class);
        assertThatThrownBy(() -> service.revokeAll(WALK, "wrong")).isInstanceOf(HandoffExceptions.AccessDenied.class);
    }

    @Test
    void it_works_once() {
        var code = service.create(WALK, TOKEN).code();

        var redeemed = service.redeem(code);

        assertThat(redeemed.walkId()).isEqualTo(WALK);
        assertThat(redeemed.token()).hasSizeGreaterThanOrEqualTo(32).isNotEqualTo(TOKEN);
        assertThatThrownBy(() -> service.redeem(code)).isInstanceOf(HandoffExceptions.NotFound.class);
    }

    @Test
    void it_expires_after_24_hours() {
        var code = service.create(WALK, TOKEN).code();
        clock.advance(Duration.ofHours(24).plusSeconds(1));

        assertThatThrownBy(() -> service.redeem(code)).isInstanceOf(HandoffExceptions.NotFound.class);
    }

    @Test
    void it_can_be_revoked_before_and_after_use() {
        var unused = service.create(WALK, TOKEN).code();
        var used = service.create(WALK, TOKEN).code();
        var token = service.redeem(used).token();
        assertThat(service.grantsRead(WALK, token)).isTrue();

        assertThat(service.revokeAll(WALK, TOKEN)).isEqualTo(2);

        assertThatThrownBy(() -> service.redeem(unused)).isInstanceOf(HandoffExceptions.NotFound.class);
        assertThat(service.grantsRead(WALK, token)).isFalse();
    }

    @Test
    void the_read_token_is_limited_to_that_walk_and_to_the_codes_lifetime() {
        var token = service.redeem(service.create(WALK, TOKEN).code()).token();

        assertThat(service.grantsRead(WALK, token)).isTrue();
        assertThat(service.grantsRead(OTHER, token)).isFalse();
        assertThat(service.grantsRead(WALK, TOKEN)).isFalse();
        assertThat(service.grantsRead(WALK, null)).isFalse();
        clock.advance(Duration.ofHours(25));
        assertThat(service.grantsRead(WALK, token)).isFalse();
    }

    @Test
    void unknown_and_malformed_codes_fail_the_same_way() {
        assertThatThrownBy(() -> service.redeem("0000-0000-0000-0000")).isInstanceOf(HandoffExceptions.NotFound.class);
        assertThatThrownBy(() -> service.redeem("nope")).isInstanceOf(HandoffExceptions.NotFound.class);
        assertThatThrownBy(() -> service.redeem(null)).isInstanceOf(HandoffExceptions.NotFound.class);
    }

    @Test
    void a_walk_cannot_mint_codes_without_end() {
        for (int i = 0; i < HandoffService.MAX_USABLE_PER_WALK; i++) {
            service.create(WALK, TOKEN);
        }

        assertThatThrownBy(() -> service.create(WALK, TOKEN)).isInstanceOf(HandoffExceptions.TooMany.class);
    }

    @Test
    void when_the_feature_is_off_nothing_works_and_no_token_is_accepted() {
        var token = service.redeem(service.create(WALK, TOKEN).code()).token();
        var code = service.create(WALK, TOKEN).code();
        var off = service(false);

        assertThatThrownBy(() -> off.create(WALK, TOKEN)).isInstanceOf(HandoffExceptions.Disabled.class);
        assertThatThrownBy(() -> off.redeem(code)).isInstanceOf(HandoffExceptions.Disabled.class);
        assertThatThrownBy(() -> off.revokeAll(WALK, TOKEN)).isInstanceOf(HandoffExceptions.Disabled.class);
        assertThat(off.grantsRead(WALK, token)).isFalse();
    }

    private static final class MovableClock extends Clock {
        private Instant now;

        MovableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private static final class InMemoryHandoffs implements HandoffRepository {
        final List<Handoff> rows = new ArrayList<>();

        @Override
        public void insert(Handoff handoff) {
            rows.add(copy(handoff));
        }

        @Override
        public Optional<Handoff> findByCodeHash(byte[] codeHash) {
            return rows.stream().filter(h -> Arrays.equals(h.codeHash(), codeHash)).findFirst().map(InMemoryHandoffs::copy);
        }

        @Override
        public Optional<Handoff> findByReadTokenHash(byte[] tokenHash) {
            return rows.stream().filter(h -> h.readTokenHash().map(t -> Arrays.equals(t, tokenHash)).orElse(false))
                .findFirst().map(InMemoryHandoffs::copy);
        }

        @Override
        public boolean saveRedemption(Handoff handoff) {
            for (int i = 0; i < rows.size(); i++) {
                Handoff stored = rows.get(i);
                if (stored.id().equals(handoff.id())) {
                    if (stored.redeemedAt().isPresent() || stored.revokedAt().isPresent()) {
                        return false;
                    }
                    rows.set(i, copy(handoff));
                    return true;
                }
            }
            return false;
        }

        @Override
        public int revokeAll(WalkId walkId, Instant now) {
            int count = 0;
            for (Handoff h : rows) {
                if (h.walkId().equals(walkId) && h.revokedAt().isEmpty()) {
                    h.revoke(now);
                    count++;
                }
            }
            return count;
        }

        @Override
        public int countUsable(WalkId walkId, Instant now) {
            return (int) rows.stream().filter(h -> h.walkId().equals(walkId) && h.usable(now)).count();
        }

        @Override
        public int deleteExpiredBefore(Instant cutoff) {
            int before = rows.size();
            rows.removeIf(h -> h.expiresAt().isBefore(cutoff));
            return before - rows.size();
        }

        private static Handoff copy(Handoff h) {
            return Handoff.restore(h.id(), h.walkId(), h.codeHash(), h.createdAt(), h.expiresAt(),
                h.redeemedAt().orElse(null), h.revokedAt().orElse(null), h.readTokenHash().orElse(null));
        }
    }
}
