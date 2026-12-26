package com.walktheplot.understanding.adapter.out.budget;

import com.walktheplot.understanding.domain.SarvamProduct;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Where daily Sarvam spend is kept, so the cap survives a restart. */
public interface UsageLedger {

    /** Adds one call's units and estimated cost to the day's row for the product; safe under concurrency. */
    void add(LocalDate day, SarvamProduct product, long units, BigDecimal estimatedInr);

    /** Estimated rupees spent on the day, across all products. */
    BigDecimal totalFor(LocalDate day);
}
