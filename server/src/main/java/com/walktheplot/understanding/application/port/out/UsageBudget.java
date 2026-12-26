package com.walktheplot.understanding.application.port.out;

import com.walktheplot.understanding.domain.SarvamProduct;

/** Daily Sarvam spending cap (SARVAM_DAILY_CAP_INR, default 150). */
public interface UsageBudget {
    /** False when the product should not be called now (cap reached, or echo lines turned off to save budget). */
    boolean allows(SarvamProduct product);

    /** Records one call. units: seconds of audio, characters, or tokens, depending on the product. */
    void record(SarvamProduct product, long units);
}
