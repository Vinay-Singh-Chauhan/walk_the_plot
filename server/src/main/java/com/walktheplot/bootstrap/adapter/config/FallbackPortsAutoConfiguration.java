package com.walktheplot.bootstrap.adapter.config;

import com.walktheplot.report.application.port.in.CreateDraftReports;
import com.walktheplot.report.application.port.in.ListWalkReports;
import com.walktheplot.understanding.application.port.in.UnderstandAnswer;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.Assessment;
import com.walktheplot.walk.application.port.in.VerifyWalkToken;
import java.util.List;
import java.util.Optional;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;

/**
 * Safe stand-ins for cross-module ports, used only while the module that implements a port has
 * not been built yet. Registered as an auto-configuration so a real @Component always wins.
 * Each stand-in fails closed: no understanding means NEEDS_TAP, no token check means deny.
 */
@AutoConfiguration
public class FallbackPortsAutoConfiguration {

    @Bean
    @ConditionalOnMissingBean
    UnderstandAnswer fallbackUnderstandAnswer() {
        return (clip, context, evaluator, budget) -> new UnderstandAnswer.Result(Assessment.needsTap(), null);
    }

    @Bean
    @ConditionalOnMissingBean
    LineWriter fallbackLineWriter() {
        return new LineWriter() {
            @Override
            public Optional<String> echoLine(com.walktheplot.shared.domain.Transcript transcript,
                                             List<com.walktheplot.shared.domain.Finding> findings,
                                             com.walktheplot.shared.domain.Language language,
                                             java.time.Duration budget) {
                return Optional.empty();
            }

            @Override
            public Optional<String> complaint(com.walktheplot.understanding.domain.ComplaintFacts facts,
                                              com.walktheplot.shared.domain.Language language,
                                              java.time.Duration budget) {
                return Optional.empty();
            }
        };
    }

    @Bean
    @ConditionalOnMissingBean
    SpeechSynthesizer fallbackSpeechSynthesizer() {
        return (text, language, budget) -> Optional.empty();
    }

    @Bean
    @ConditionalOnMissingBean
    UsageBudget fallbackUsageBudget() {
        return new UsageBudget() {
            @Override
            public boolean allows(com.walktheplot.understanding.domain.SarvamProduct product) {
                return true;
            }

            @Override
            public void record(com.walktheplot.understanding.domain.SarvamProduct product, long units) {
                // nothing recorded until the budget module is wired
            }
        };
    }

    @Bean
    @ConditionalOnMissingBean
    CreateDraftReports fallbackCreateDraftReports() {
        return (walkId, answerId, demo, findings, point) -> {
            throw new IllegalStateException("report module is not wired yet");
        };
    }

    @Bean
    @ConditionalOnMissingBean
    ListWalkReports fallbackListWalkReports() {
        return walkId -> List.of();
    }

    @Bean
    @ConditionalOnMissingBean
    VerifyWalkToken fallbackVerifyWalkToken() {
        return new VerifyWalkToken() {
            @Override
            public boolean owns(com.walktheplot.shared.domain.WalkId walkId, String rawToken) {
                return false;
            }

            @Override
            public boolean isDemo(com.walktheplot.shared.domain.WalkId walkId) {
                return false;
            }
        };
    }
}
