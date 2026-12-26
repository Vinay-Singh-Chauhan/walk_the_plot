package com.walktheplot.walk.adapter.out.echo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.walk.fakes.WalkModuleFixture;
import java.time.Duration;
import org.junit.jupiter.api.Test;

class InMemoryEchoAudioStoreTests {

    final WalkModuleFixture.MutableClock clock = new WalkModuleFixture.MutableClock(WalkModuleFixture.NOW);
    final InMemoryEchoAudioStore store = new InMemoryEchoAudioStore(2, clock);

    @Test
    void keeps_audio_for_ten_minutes() {
        AnswerId id = AnswerId.random();
        store.put(id, new byte[] {1, 2});

        clock.advance(Duration.ofMinutes(9));
        assertThat(store.get(id)).hasValueSatisfying(mp3 -> assertThat(mp3).containsExactly(1, 2));
        clock.advance(Duration.ofMinutes(1));
        assertThat(store.get(id)).isEmpty();
        assertThat(store.size()).isZero();
    }

    @Test
    void drops_the_oldest_when_full_and_hands_out_copies() {
        AnswerId first = AnswerId.random();
        AnswerId second = AnswerId.random();
        AnswerId third = AnswerId.random();
        store.put(first, new byte[] {1});
        store.put(second, new byte[] {2});
        store.put(second, new byte[] {22});
        store.put(third, new byte[] {3});

        assertThat(store.get(first)).isEmpty();
        assertThat(store.get(second)).hasValueSatisfying(mp3 -> assertThat(mp3).containsExactly(22));
        store.get(third).orElseThrow()[0] = 9;
        assertThat(store.get(third).orElseThrow()).containsExactly(3);
        assertThatThrownBy(() -> new InMemoryEchoAudioStore(0, clock)).isInstanceOf(IllegalArgumentException.class);
    }
}
