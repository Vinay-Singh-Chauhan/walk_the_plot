package com.walktheplot.understanding.adapter.config;

import static org.assertj.core.api.Assertions.assertThat;

import com.walktheplot.TestcontainersConfiguration;
import com.walktheplot.understanding.adapter.out.budget.DailySpendBudget;
import com.walktheplot.understanding.adapter.out.sarvam.language.BulbulSpeechSynthesizer;
import com.walktheplot.understanding.adapter.out.sarvam.language.SarvamLineWriter;
import com.walktheplot.understanding.application.port.out.LineWriter;
import com.walktheplot.understanding.application.port.out.SpeechSynthesizer;
import com.walktheplot.understanding.application.port.out.UsageBudget;
import com.walktheplot.understanding.domain.SarvamProduct;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** The real adapters replace the K2 fallbacks, and a recorded call lands in sarvam_usage. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {"wtp.sarvam.api-key=", "wtp.sarvam.daily-cap-inr=150"})
class LanguageWiringBudgetTests {

    @Autowired
    private UsageBudget budget;

    @Autowired
    private LineWriter lineWriter;

    @Autowired
    private SpeechSynthesizer speech;

    @Autowired
    private JdbcClient jdbc;

    @Test
    void wiresTheRealAdaptersAndPersistsSpend() {
        assertThat(budget).isInstanceOf(DailySpendBudget.class);
        assertThat(lineWriter).isInstanceOf(SarvamLineWriter.class);
        assertThat(speech).isInstanceOf(BulbulSpeechSynthesizer.class);

        budget.record(SarvamProduct.TEXT_TO_SPEECH, 100);

        assertThat(jdbc.sql("SELECT COALESCE(SUM(units), 0) FROM sarvam_usage WHERE product = 'TEXT_TO_SPEECH'")
            .query(Long.class).single()).isGreaterThanOrEqualTo(100L);
        assertThat(budget.allows(SarvamProduct.SPEECH_TO_TEXT)).isTrue();
    }
}
