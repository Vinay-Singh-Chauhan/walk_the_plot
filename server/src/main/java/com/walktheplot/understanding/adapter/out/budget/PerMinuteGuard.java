package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.time.Clock;
import java.util.EnumMap;
import java.util.Map;

/**
 * Keeps our own calls below Sarvam's per-account request limits (wtp.sarvam.per-minute-limits),
 * so we stop before Sarvam answers 429. One fixed window per calendar minute, in memory: right for
 * one server; move to Redis when there are two.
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

    /** Takes one request slot for this minute; false when the product's limit is used up. */
    public boolean tryAcquire(SarvamProduct product) {
        Integer limit = limits.get(product);
        if (limit == null) {
            return true;
        }
        long minute = clock.millis() / 60_000L;
        Window window = windows.get(product);
        synchronized (window) {
            if (window.minute != minute) {
                window.minute = minute;
                window.used = 0;
            }
            if (window.used >= limit) {
                return false;
            }
            window.used++;
            return true;
        }
    }
}
