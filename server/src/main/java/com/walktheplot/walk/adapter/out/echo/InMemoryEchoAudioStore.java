package com.walktheplot.walk.adapter.out.echo;

import com.walktheplot.shared.domain.AnswerId;
import com.walktheplot.walk.application.port.out.EchoAudioStore;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/**
 * Echo line mp3s in memory: each kept for 10 minutes, and at most a fixed number at once (oldest go first).
 * One server only; a restart loses them and the app plays the recorded clue instead.
 */
public class InMemoryEchoAudioStore implements EchoAudioStore {
    public static final Duration TIME_TO_LIVE = Duration.ofMinutes(10);

    private record Entry(byte[] mp3, Instant expiresAt) {
    }

    private final Map<AnswerId, Entry> entries = new LinkedHashMap<>();
    private final int maxEntries;
    private final Clock clock;

    public InMemoryEchoAudioStore(int maxEntries, Clock clock) {
        if (maxEntries < 1) {
            throw new IllegalArgumentException("max entries must be at least 1");
        }
        this.maxEntries = maxEntries;
        this.clock = clock;
    }

    @Override
    public synchronized void put(AnswerId answerId, byte[] mp3) {
        Instant now = clock.instant();
        evictExpired(now);
        entries.remove(answerId);
        entries.put(answerId, new Entry(mp3.clone(), now.plus(TIME_TO_LIVE)));
        Iterator<AnswerId> oldest = entries.keySet().iterator();
        while (entries.size() > maxEntries) {
            oldest.next();
            oldest.remove();
        }
    }

    @Override
    public synchronized Optional<byte[]> get(AnswerId answerId) {
        evictExpired(clock.instant());
        return Optional.ofNullable(entries.get(answerId)).map(entry -> entry.mp3().clone());
    }

    synchronized int size() {
        return entries.size();
    }

    private void evictExpired(Instant now) {
        entries.values().removeIf(entry -> !now.isBefore(entry.expiresAt()));
    }
}
