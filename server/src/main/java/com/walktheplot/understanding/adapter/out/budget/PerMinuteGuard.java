package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;

/**
 * Keeps our own calls below Sarvam's per-account request limits (wtp.sarvam.per-minute-limits),
 * so we stop before Sarvam answers 429. Calls are counted when they are recorded, so asking whether
 * a call is allowed (which several layers may do for the same call) never uses up the limit. One
 * fixed window per calendar minute, in memory: right for one server; move to Redis when there are two.
 */
public final class PerMinuteGuard {

    private static final class Window {
        long minute = Long.MIN_VALUE;
        int used;
    }

    private final Map<SarvamProduct, Integer> limits;
    private final Map<SarvamProduct, Window> windows = new EnumMap<>(SarvamProduct.class);
    private final Clock clock;

    public PerMinuteGuard(Map<SarvamProduct, Integer> limits, Clock clock) {
        this.limits = new EnumMap<>(SarvamProduct.class);
        this.limits.putAll(limits);
        this.clock = clock;
        for (SarvamProduct product : SarvamProduct.values()) {
            windows.put(product, new Window());
        }
    }

    /** True while the product has used fewer calls than its limit this minute. Takes nothing. */
    public boolean hasRoom(SarvamProduct product) {
        Integer limit = limits.get(product);
        if (limit == null) {
            return true;
        }
        Window window = windows.get(product);
        synchronized (window) {
            roll(window);
            return window.used < limit;
        }
    }

    /** Counts one call made this minute. */
    public void count(SarvamProduct product) {
        Window window = windows.get(product);
        synchronized (window) {
            roll(window);
            window.used++;
        }
    }

    private void roll(Window window) {
        long minute = clock.millis() / 60_000L;
        if (window.minute != minute) {
            window.minute = minute;
            window.used = 0;
        }
    }
}
