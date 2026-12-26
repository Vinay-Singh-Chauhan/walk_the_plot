package com.walktheplot.report;

import com.walktheplot.report.fakes.FakeLineWriter;
import com.walktheplot.report.fakes.FakeWalkTokens;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

/**
 * Controllable stand-ins for the walk token check (VerifyWalkToken) and the model (LineWriter),
 * for report and handoff integration tests. @Primary, so they win over the real beans once the
 * walk and understanding modules land.
 */
@TestConfiguration(proxyBeanMethods = false)
public class ReportTestPorts {

    @Bean
    @Primary
    FakeWalkTokens testWalkTokens() {
        return new FakeWalkTokens();
    }

    @Bean
    @Primary
    FakeLineWriter testLineWriter() {
        return new FakeLineWriter();
    }
}
