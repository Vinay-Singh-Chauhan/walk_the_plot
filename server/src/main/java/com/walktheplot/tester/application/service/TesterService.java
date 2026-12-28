package com.walktheplot.tester.application.service;

import com.walktheplot.tester.application.port.in.SignUpTester;
import com.walktheplot.tester.application.port.out.TesterRepository;
import com.walktheplot.tester.domain.TesterEmail;
import java.time.Clock;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class TesterService implements SignUpTester {

    private final TesterRepository testers;
    private final Clock clock;

    public TesterService(TesterRepository testers, ObjectProvider<Clock> clock) {
        this.testers = testers;
        this.clock = clock.getIfAvailable(Clock::systemUTC);
    }

    @Override
    public void signUp(TesterEmail email) {
        testers.add(email, clock.instant());
    }
}
