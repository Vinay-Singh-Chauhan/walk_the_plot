package com.walktheplot.understanding.adapter.out.budget;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/** V4__sarvam_usage.sql on a real PostgreSQL: the upsert adds up, even from many threads at once. */
@Testcontainers
class JdbcUsageLedgerBudgetTests {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer(DockerImageName.parse("postgres:17"));

    private static DriverManagerDataSource dataSource;
    private static final LocalDate DAY = LocalDate.of(2026, 12, 26);

    private JdbcClient jdbc;
    private JdbcUsageLedger ledger;

    @BeforeAll
    static void migrate() {
        dataSource = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        Flyway.configure().dataSource(dataSource).locations("classpath:db/migration").load().migrate();
    }

    @BeforeEach
    void clean() {
        jdbc = JdbcClient.create(dataSource);
        jdbc.sql("DELETE FROM sarvam_usage").update();
        ledger = new JdbcUsageLedger(jdbc);
    }

    @Test
    void upsertAddsToTheDaysRowForTheProduct() {
        ledger.add(DAY, SarvamProduct.TEXT_TO_SPEECH, 100, new BigDecimal("0.200000"));
        ledger.add(DAY, SarvamProduct.TEXT_TO_SPEECH, 50, new BigDecimal("0.100000"));
        ledger.add(DAY, SarvamProduct.CHAT, 1_000, new BigDecimal("0.013000"));
        ledger.add(DAY.plusDays(1), SarvamProduct.CHAT, 1_000, new BigDecimal("5"));

        assertThat(jdbc.sql("SELECT units FROM sarvam_usage WHERE day = ? AND product = 'TEXT_TO_SPEECH'")
            .param(DAY).query(Long.class).single()).isEqualTo(150L);
        assertThat(jdbc.sql("SELECT count(*) FROM sarvam_usage").query(Long.class).single()).isEqualTo(3L);
        assertThat(ledger.totalFor(DAY)).isEqualByComparingTo("0.313");
        assertThat(ledger.totalFor(DAY.minusDays(1))).isEqualByComparingTo("0");
    }

    @Test
    void concurrentUpsertsLoseNothing() throws InterruptedException {
        int threads = 8;
        int callsEach = 50;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch go = new CountDownLatch(1);
        for (int t = 0; t < threads; t++) {
            pool.submit(() -> {
                go.await();
                for (int i = 0; i < callsEach; i++) {
                    ledger.add(DAY, SarvamProduct.SPEECH_TO_TEXT, 8, new BigDecimal("0.065334"));
                }
                return null;
            });
        }
        go.countDown();
        pool.shutdown();
        assertThat(pool.awaitTermination(60, TimeUnit.SECONDS)).isTrue();

        assertThat(jdbc.sql("SELECT units FROM sarvam_usage WHERE product = 'SPEECH_TO_TEXT'")
            .query(Long.class).single()).isEqualTo(8L * threads * callsEach);
        assertThat(ledger.totalFor(DAY)).isEqualByComparingTo(new BigDecimal("0.065334").multiply(BigDecimal.valueOf(400)));
    }

    @Test
    void rejectsAnUnknownProduct() {
        assertThatThrownBy(() -> jdbc.sql(
            "INSERT INTO sarvam_usage (day, product, units, estimated_inr) VALUES (?, 'GUESSWORK', 1, 0)")
            .param(DAY).update())
            .hasMessageContaining("sarvam_usage_product_check");
    }

    @Test
    void feedsTheDailyCapAcrossARestart() {
        SarvamPrices prices = new SarvamPrices(new BigDecimal("0.49"), new BigDecimal("2.00"),
            new BigDecimal("10"), new BigDecimal("25"), new BigDecimal("4"));
        java.time.Clock clock = java.time.Clock.fixed(java.time.Instant.parse("2026-12-26T10:00:00Z"), java.time.ZoneOffset.UTC);
        PerMinuteGuard guard = new PerMinuteGuard(java.util.Map.of(), clock);
        new DailySpendBudget(ledger, prices, new BigDecimal("150"), true, guard, clock)
            .record(SarvamProduct.TEXT_TO_SPEECH, 60_000); // ₹120, 80%

        DailySpendBudget restarted = new DailySpendBudget(new JdbcUsageLedger(jdbc), prices, new BigDecimal("150"), true, guard, clock);

        assertThat(restarted.allows(SarvamProduct.CHAT)).isFalse();
        assertThat(restarted.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
    }
}
