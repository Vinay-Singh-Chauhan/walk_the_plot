package com.walktheplot.tester.application.port.out;

import com.walktheplot.tester.domain.TesterEmail;
import java.time.Instant;

public interface TesterRepository {

    /** Does nothing when the address is already there. */
    void add(TesterEmail email, Instant now);

    int deleteCreatedBefore(Instant cutoff);
}
