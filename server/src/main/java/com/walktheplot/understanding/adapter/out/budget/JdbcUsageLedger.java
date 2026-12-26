package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.time.LocalDate;
import org.springframework.jdbc.core.simple.JdbcClient;

/** PostgreSQL ledger (V4__sarvam_usage.sql). One atomic upsert per call; no transaction held open. */
public final class JdbcUsageLedger implements UsageLedger {

    private static final String UPSERT = """
        INSERT INTO sarvam_usage (day, product, units, estimated_inr, updated_at)
        VALUES (:day, :product, :units, :inr, now())
        ON CONFLICT (day, product) DO UPDATE
           SET units = sarvam_usage.units + EXCLUDED.units,
               estimated_inr = sarvam_usage.estimated_inr + EXCLUDED.estimated_inr,
               updated_at = now()
        """;

    private static final String TOTAL = """
        SELECT COALESCE(SUM(estimated_inr), 0) FROM sarvam_usage WHERE day = :day
        """;

    private final JdbcClient jdbc;

    public JdbcUsageLedger(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(LocalDate day, SarvamProduct product, long units, BigDecimal estimatedInr) {
        jdbc.sql(UPSERT)
            .param("day", day)
            .param("product", product.name())
            .param("units", Math.max(0, units))
            .param("inr", estimatedInr.max(BigDecimal.ZERO))
            .update();
    }

    @Override
    public BigDecimal totalFor(LocalDate day) {
        return jdbc.sql(TOTAL).param("day", day).query(BigDecimal.class).single();
    }
}
