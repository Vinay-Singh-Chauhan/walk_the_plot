package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * The daily Sarvam spending cap (SARVAM_DAILY_CAP_INR, default ₹150), reset at IST midnight.
 *
 * <ul>
 *   <li>From 80% of the cap: no 105B and no Bulbul, so echo lines go first.</li>
 *   <li>At 100%: nothing, so answers turn into taps at once and the story keeps playing recorded audio.</li>
 *   <li>Echo turned off (FEATURE_ECHO=false): no Bulbul.</li>
 *   <li>Always: a per-minute guard below Sarvam's account request limits, counted on {@link #record}.</li>
 * </ul>
 *
 * Spend is kept in memory for speed and written through to the ledger, which is read back at the
 * start of each IST day so a restart does not reset the cap. Logs at 50%, 80% and 100% once a day,
 * with amounts only.
 */
public final class DailySpendBudget implements UsageBudget {

    public static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Logger log = LoggerFactory.getLogger(DailySpendBudget.class);
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final int[] ALERT_LEVELS = {50, 80, 100};
    static final int ECHO_OFF_PERCENT = 80;

    private final UsageLedger ledger;
    private final SarvamPrices prices;
    private final BigDecimal capInr;
    private final boolean echoEnabled;
    private final PerMinuteGuard perMinute;
    private final Clock clock;

    private final Object lock = new Object();
    private LocalDate day;
    private BigDecimal spent = BigDecimal.ZERO;
    private int alertedLevel;

    public DailySpendBudget(UsageLedger ledger, SarvamPrices prices, BigDecimal capInr, boolean echoEnabled,
                            PerMinuteGuard perMinute, Clock clock) {
        this.ledger = Objects.requireNonNull(ledger, "ledger");
        this.prices = Objects.requireNonNull(prices, "prices");
        this.capInr = Objects.requireNonNull(capInr, "cap");
        this.echoEnabled = echoEnabled;
        this.perMinute = Objects.requireNonNull(perMinute, "per-minute guard");
        this.clock = Objects.requireNonNull(clock, "clock");
    }

    /** A pure check: asking twice for the same call is safe. */
    @Override
    public boolean allows(SarvamProduct product) {
        if (product == SarvamProduct.TEXT_TO_SPEECH && !echoEnabled) {
            return false;
        }
        int percent = percentUsed();
        if (percent >= 100) {
            return false;
        }
        if (percent >= ECHO_OFF_PERCENT && (product == SarvamProduct.CHAT || product == SarvamProduct.TEXT_TO_SPEECH)) {
            return false;
        }
        return perMinute.hasRoom(product);
    }

    @Override
    public void record(SarvamProduct product, long units) {
        add(product, units, prices.cost(product, units));
    }

    /** Exact chat spend: Sarvam prices 105B input and output tokens differently. */
    public void recordChat(long inputTokens, long outputTokens) {
        add(SarvamProduct.CHAT, Math.max(0, inputTokens) + Math.max(0, outputTokens),
            prices.chat(inputTokens, outputTokens));
    }

    /** Estimated rupees spent today (IST). */
    public BigDecimal spentToday() {
        synchronized (lock) {
            rollOver();
            return spent;
        }
    }

    public boolean echoEnabled() {
        return echoEnabled;
    }

    private void add(SarvamProduct product, long units, BigDecimal inr) {
        perMinute.count(product);
        LocalDate today;
        int crossed = 0;
        synchronized (lock) {
            rollOver();
            today = day;
            spent = spent.add(inr);
            int percent = percent(spent);
            for (int level : ALERT_LEVELS) {
                if (percent >= level && alertedLevel < level) {
                    crossed = level;
                }
            }
            if (crossed > 0) {
                alertedLevel = crossed;
            }
        }
        if (crossed > 0) {
            alert(crossed);
        }
        try {
            ledger.add(today, product, units, inr);
        } catch (RuntimeException dbDown) {
            log.warn("Sarvam usage for {} not saved ({}); the in-memory total still counts it",
                product, dbDown.getClass().getSimpleName());
        }
    }

    private int percentUsed() {
        synchronized (lock) {
            rollOver();
            return percent(spent);
        }
    }

    /** Called under the lock: on a new IST day, start from what the ledger already holds for it. */
    private void rollOver() {
        LocalDate today = LocalDate.now(clock.withZone(IST));
        if (today.equals(day)) {
            return;
        }
        day = today;
        alertedLevel = 0;
        try {
            spent = ledger.totalFor(today);
        } catch (RuntimeException dbDown) {
            log.warn("Sarvam usage for today could not be read ({}); counting from zero",
                dbDown.getClass().getSimpleName());
            spent = BigDecimal.ZERO;
        }
        int percent = percent(spent);
        for (int level : ALERT_LEVELS) {
            if (percent >= level) {
                alertedLevel = level;
            }
        }
        if (alertedLevel > 0) {
            alert(alertedLevel);
        }
    }

    private int percent(BigDecimal amount) {
        if (capInr.signum() <= 0) {
            return 100;
        }
        return amount.multiply(HUNDRED).divide(capInr, 0, RoundingMode.DOWN).min(BigDecimal.valueOf(1_000)).intValue();
    }

    private void alert(int level) {
        String effect = switch (level) {
            case 100 -> "every Sarvam call is off; answers use taps and recorded audio until IST midnight";
            case 80 -> "echo lines and live speech are off until IST midnight";
            default -> "no change yet";
        };
        log.warn("Sarvam spend reached {}% of the daily cap of {} INR: {}", level, capInr.toPlainString(), effect);
    }
}
