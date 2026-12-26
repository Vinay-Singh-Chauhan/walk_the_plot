package com.walktheplot.understanding.adapter.out.budget;

import static org.assertj.core.api.Assertions.assertThat;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

class SpendCapBudgetTests {

    /** 26 Dec 2026, 23:59:00 IST. */
    private static final Instant BEFORE_IST_MIDNIGHT = Instant.parse("2026-12-26T18:29:00Z");
    private static final SarvamPrices PRICES = new SarvamPrices(new BigDecimal("0.49"), new BigDecimal("2.00"),
        new BigDecimal("10"), new BigDecimal("25"), new BigDecimal("4"));
    private static final Map<SarvamProduct, Integer> ROOMY = Map.of(
        SarvamProduct.SPEECH_TO_TEXT, 100_000, SarvamProduct.DECISION, 100_000,
        SarvamProduct.CHAT, 100_000, SarvamProduct.TEXT_TO_SPEECH, 100_000);

    /** A ledger in memory, keyed by day and product, that can be switched off like a dead database. */
    static final class MemoryLedger implements UsageLedger {
        final Map<String, BigDecimal> inr = new ConcurrentHashMap<>();
        final Map<String, Long> units = new ConcurrentHashMap<>();
        volatile boolean down;

        @Override
        public void add(LocalDate day, SarvamProduct product, long u, BigDecimal estimatedInr) {
            if (down) {
                throw new IllegalStateException("database down");
            }
            inr.merge(day + "/" + product, estimatedInr, BigDecimal::add);
            units.merge(day + "/" + product, u, Long::sum);
        }

        @Override
        public BigDecimal totalFor(LocalDate day) {
            if (down) {
                throw new IllegalStateException("database down");
            }
            return inr.entrySet().stream().filter(e -> e.getKey().startsWith(day + "/"))
                .map(Map.Entry::getValue).reduce(BigDecimal.ZERO, BigDecimal::add);
        }
    }

    static final class MutableClock extends Clock {
        volatile Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration by) {
            now = now.plus(by);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            MutableClock self = this;
            return new Clock() {
                @Override
                public ZoneId getZone() {
                    return zone;
                }

                @Override
                public Clock withZone(ZoneId z) {
                    return self.withZone(z);
                }

                @Override
                public Instant instant() {
                    return self.now;
                }
            };
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MemoryLedger ledger = new MemoryLedger();
    private final MutableClock clock = new MutableClock(BEFORE_IST_MIDNIGHT.minus(Duration.ofHours(10)));
    private final ListAppender<ILoggingEvent> logs = new ListAppender<>();
    private final Logger budgetLog = (Logger) LoggerFactory.getLogger(DailySpendBudget.class);

    @BeforeEach
    void captureLogs() {
        logs.start();
        budgetLog.addAppender(logs);
    }

    @AfterEach
    void releaseLogs() {
        budgetLog.detachAppender(logs);
    }

    private DailySpendBudget budget(String capInr, boolean echo) {
        return new DailySpendBudget(ledger, PRICES, new BigDecimal(capInr), echo, new PerMinuteGuard(ROOMY, clock), clock);
    }

    /** Spends on Bulbul at ₹2 per 1,000 characters, so 500 characters is exactly ₹1. */
    private static void spendTts(DailySpendBudget budget, long chars) {
        budget.record(SarvamProduct.TEXT_TO_SPEECH, chars);
    }

    @Test
    void allowsEverythingBelowEightyPercent() {
        DailySpendBudget budget = budget("10", true);
        spendTts(budget, 3_950); // ₹7.90, 79%

        for (SarvamProduct product : SarvamProduct.values()) {
            assertThat(budget.allows(product)).as(product.name()).isTrue();
        }
    }

    @Test
    void turnsOffEchoLinesFirstAtEightyPercent() {
        DailySpendBudget budget = budget("10", true);
        spendTts(budget, 4_000); // ₹8.00, 80%

        assertThat(budget.allows(SarvamProduct.CHAT)).isFalse();
        assertThat(budget.allows(SarvamProduct.TEXT_TO_SPEECH)).isFalse();
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
        assertThat(budget.allows(SarvamProduct.DECISION)).isTrue();
    }

    @Test
    void turnsOffEverythingAtTheCap() {
        DailySpendBudget budget = budget("10", true);
        spendTts(budget, 5_000); // ₹10.00, 100%

        for (SarvamProduct product : SarvamProduct.values()) {
            assertThat(budget.allows(product)).as(product.name()).isFalse();
        }
    }

    @Test
    void echoFeatureOffTurnsOffBulbulOnly() {
        DailySpendBudget budget = budget("150", false);

        assertThat(budget.allows(SarvamProduct.TEXT_TO_SPEECH)).isFalse();
        assertThat(budget.allows(SarvamProduct.CHAT)).isTrue();
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
        assertThat(budget.echoEnabled()).isFalse();
    }

    @Test
    void resetsAtIstMidnight() {
        clock.now = BEFORE_IST_MIDNIGHT;
        DailySpendBudget budget = budget("10", true);
        spendTts(budget, 5_000);
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isFalse();

        clock.advance(Duration.ofSeconds(59)); // 23:59:59 IST
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isFalse();

        clock.advance(Duration.ofSeconds(1)); // 00:00:00 IST, still 18:30 UTC on the same UTC day
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
        assertThat(budget.spentToday()).isEqualByComparingTo("0");
        assertThat(ledger.inr).containsKey("2026-12-26/TEXT_TO_SPEECH");
    }

    @Test
    void picksUpTodaysSpendAfterARestart() {
        budget("10", true).record(SarvamProduct.TEXT_TO_SPEECH, 4_500); // ₹9

        DailySpendBudget restarted = budget("10", true);

        assertThat(restarted.spentToday()).isEqualByComparingTo("9");
        assertThat(restarted.allows(SarvamProduct.CHAT)).isFalse();
        assertThat(restarted.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
    }

    @Test
    void pricesEachProductFromConfiguration() {
        DailySpendBudget budget = budget("150", true);

        budget.record(SarvamProduct.SPEECH_TO_TEXT, 60);
        assertThat(budget.spentToday()).isEqualByComparingTo("0.49");
        budget.record(SarvamProduct.TEXT_TO_SPEECH, 1_000);
        assertThat(budget.spentToday()).isEqualByComparingTo("2.49");
        budget.record(SarvamProduct.DECISION, 1_000_000);
        assertThat(budget.spentToday()).isEqualByComparingTo("6.49");
        budget.recordChat(1_000_000, 1_000_000);
        assertThat(budget.spentToday()).isEqualByComparingTo("41.49");
        budget.record(SarvamProduct.CHAT, 1_000_000); // no split: priced at the output rate
        assertThat(budget.spentToday()).isEqualByComparingTo("66.49");
        assertThat(ledger.units.get("2026-12-26/CHAT")).isEqualTo(3_000_000L);
    }

    @Test
    void logsEachThresholdOncePerDayWithoutPrivateData() {
        DailySpendBudget budget = budget("10", true);

        spendTts(budget, 2_500); // 50%
        spendTts(budget, 100);
        spendTts(budget, 1_400); // 80%
        spendTts(budget, 100);
        spendTts(budget, 1_000); // 100%+
        spendTts(budget, 100);

        assertThat(logs.list).filteredOn(e -> e.getLevel() == Level.WARN)
            .extracting(ILoggingEvent::getFormattedMessage)
            .hasSize(3)
            .anyMatch(m -> m.startsWith("Sarvam spend reached 50%"))
            .anyMatch(m -> m.startsWith("Sarvam spend reached 80%"))
            .anyMatch(m -> m.startsWith("Sarvam spend reached 100%"));
    }

    @Test
    void keepsCountingWhenTheDatabaseIsDown() {
        DailySpendBudget budget = budget("10", true);
        ledger.down = true;

        spendTts(budget, 5_000);

        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isFalse();
    }

    @Test
    void startsFromZeroWhenTheDatabaseIsDownAtStartOfDay() {
        ledger.down = true;

        assertThat(budget("10", true).allows(SarvamProduct.CHAT)).isTrue();
    }

    @Test
    void aZeroCapAllowsNothing() {
        assertThat(budget("0", true).allows(SarvamProduct.SPEECH_TO_TEXT)).isFalse();
    }

    @Test
    void stopsAtThePerMinuteLimitAndReopensNextMinute() {
        clock.now = Instant.parse("2026-12-26T10:00:00Z");
        DailySpendBudget budget = new DailySpendBudget(ledger, PRICES, new BigDecimal("150"), true,
            new PerMinuteGuard(Map.of(SarvamProduct.CHAT, 2), clock), clock);

        assertThat(budget.allows(SarvamProduct.CHAT)).isTrue();
        assertThat(budget.allows(SarvamProduct.CHAT)).as("asking again uses nothing").isTrue();
        budget.recordChat(100, 10);
        assertThat(budget.allows(SarvamProduct.CHAT)).isTrue();
        budget.recordChat(100, 10);
        assertThat(budget.allows(SarvamProduct.CHAT)).isFalse();
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();

        clock.advance(Duration.ofSeconds(60));
        assertThat(budget.allows(SarvamProduct.CHAT)).isTrue();
    }

    @Test
    void recordIsSafeUnderConcurrency() throws InterruptedException {
        DailySpendBudget budget = budget("100000", true);
        int threads = 16;
        int callsEach = 2_000;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch go = new CountDownLatch(1);
        for (int t = 0; t < threads; t++) {
            pool.submit(() -> {
                go.await();
                for (int i = 0; i < callsEach; i++) {
                    budget.record(SarvamProduct.TEXT_TO_SPEECH, 1); // ₹0.002 each
                    budget.allows(SarvamProduct.CHAT);
                }
                return null;
            });
        }
        go.countDown();
        pool.shutdown();
        assertThat(pool.awaitTermination(30, TimeUnit.SECONDS)).isTrue();

        BigDecimal expected = new BigDecimal("0.002").multiply(BigDecimal.valueOf((long) threads * callsEach));
        assertThat(budget.spentToday()).isEqualByComparingTo(expected);
        assertThat(ledger.totalFor(LocalDate.of(2026, 12, 26))).isEqualByComparingTo(expected);
        assertThat(ledger.units.get("2026-12-26/TEXT_TO_SPEECH")).isEqualTo((long) threads * callsEach);
    }
}
