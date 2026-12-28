package com.walktheplot.tester.application.port.in;

import com.walktheplot.tester.domain.TesterEmail;

/** POST /testers. Signing up twice is the same as once, and the caller is never told which it was. */
public interface SignUpTester {

    void signUp(TesterEmail email);
}
